// Firestore 讀取規則(TC-FSR-01～09、TC-TIME-05)。
// 執行：在專案根目錄 `firebase emulators:exec --only firestore --project demo-aiguide "npm --prefix tests/firestore-rules test"`
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";
import { doc, getDoc, setDoc } from "firebase/firestore";

let env: RulesTestEnvironment;

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-aiguide",
    firestore: { rules: readFileSync(resolve(__dirname, "../../firestore.rules"), "utf8") },
  });
});
afterAll(async () => { await env.cleanup(); });

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, "visits/V1"), { user_id: "U1", orders: ["EXAM_BLOOD"] });
    await setDoc(doc(db, "patients/P1"), { name: "林曉安", orders: ["EXAM_BLOOD"] });
    await setDoc(doc(db, "segment_timings/T1"), { x: 1 });
    await setDoc(doc(db, "notifications/U1/items/N1"), { text: "x" });
    await setDoc(doc(db, "help_alerts/H_BOTH"), { recipients: ["UNIT_NURSING_STATION", "UNIT_SERVICE_DESK"] });
    await setDoc(doc(db, "help_alerts/H_DESK"), { recipients: ["UNIT_SERVICE_DESK"] });
    await setDoc(doc(db, "change_requests/C_LAB"), { department: "檢驗科" });
    await setDoc(doc(db, "change_requests/C_RAD"), { department: "放射科" });
    await setDoc(doc(db, "model_settings_versions/s1"), { checker_mode: "rules" });
    await setDoc(doc(db, "data_versions/v1"), { v: 1 });
  });
});

const patient = (uid: string) => env.authenticatedContext(uid).firestore();
const staff = (uid: string, claims: Record<string, string>) => env.authenticatedContext(uid, claims).firestore();

describe("病人", () => {
  it("TC-FSR-01 讀自己的就醫與通知", async () => {
    await assertSucceeds(getDoc(doc(patient("U1"), "visits/V1")));
    await assertSucceeds(getDoc(doc(patient("U1"), "notifications/U1/items/N1")));
  });
  it("TC-FSR-02 讀別人的就醫與通知", async () => {
    await assertFails(getDoc(doc(patient("U2"), "visits/V1")));
    await assertFails(getDoc(doc(patient("U2"), "notifications/U1/items/N1")));
  });
  it("TC-FSR-03 / TC-TIME-05 不能讀病歷與指標原始紀錄", async () => {
    await assertFails(getDoc(doc(patient("U1"), "patients/P1")));
    await assertFails(getDoc(doc(patient("U1"), "segment_timings/T1")));
  });
});

describe("寫入與未登入", () => {
  it("TC-FSR-04 任何角色都不能寫入", async () => {
    const admin = staff("A1", { role: "nursing_admin" });
    await assertFails(setDoc(doc(admin, "data_versions/v9"), { v: 9 }));
    await assertFails(setDoc(doc(patient("U1"), "visits/V1"), { user_id: "U1", orders: [] }));
    await assertFails(setDoc(doc(patient("U1"), "notifications/U1/items/N9"), { text: "x" }));
    await assertFails(setDoc(doc(env.unauthenticatedContext().firestore(), "visits/V9"), { user_id: "U9" }));
  });
  it("TC-FSR-05 未登入不能讀", async () => {
    const anon = env.unauthenticatedContext().firestore();
    for (const p of ["visits/V1", "notifications/U1/items/N1", "help_alerts/H_BOTH", "data_versions/v1"]) {
      await assertFails(getDoc(doc(anon, p)));
    }
  });
});

describe("後台角色", () => {
  it("TC-FSR-06 求助通報：四種員工角色皆可讀，病人不可讀(D-086)", async () => {
    for (const claims of [{ role: "nursing_station" }, { role: "service_desk" },
      { role: "department", department: "檢驗科" }, { role: "nursing_admin" }]) {
      await assertSucceeds(getDoc(doc(staff("X1", claims), "help_alerts/H_BOTH")));
      await assertSucceeds(getDoc(doc(staff("X1", claims), "help_alerts/H_DESK")));
    }
    await assertFails(getDoc(doc(staff("U1", { role: "patient" }), "help_alerts/H_BOTH")));
  });
  it("TC-FSR-07 部門人員只能讀自己部門的送審紀錄", async () => {
    const dept = staff("D1", { role: "department", department: "檢驗科" });
    await assertSucceeds(getDoc(doc(dept, "change_requests/C_LAB")));
    await assertFails(getDoc(doc(dept, "change_requests/C_RAD")));
  });
  it("TC-FSR-08 護理行政讀變更與模型設定；部門人員不能讀模型設定", async () => {
    const admin = staff("A1", { role: "nursing_admin" });
    await assertSucceeds(getDoc(doc(admin, "change_requests/C_RAD")));
    await assertSucceeds(getDoc(doc(admin, "model_settings_versions/s1")));
    await assertFails(getDoc(doc(staff("D1", { role: "department", department: "檢驗科" }), "model_settings_versions/s1")));
  });
  it("TC-FSR-09 沒有角色宣告的已登入帳號不能讀後台集合", async () => {
    const nobody = patient("X1");
    for (const p of ["change_requests/C_LAB", "model_settings_versions/s1", "help_alerts/H_BOTH", "data_versions/v1"]) {
      await assertFails(getDoc(doc(nobody, p)));
    }
  });
});
