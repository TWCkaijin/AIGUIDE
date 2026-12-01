"""為 mock_data_draft/hospital_map.json 產生草稿 layout(D-050)：示意座標、走廊折線、牆壁。
用法：python3 scripts/gen_map_layout.py [資料目錄]。座標與牆壁是畫面示意，待小組依 D-019 核對。"""
import json
import sys
from pathlib import Path

W, H = 1000, 640


def hwall(y, x1, x2, gaps=()):
    """水平牆，gaps 為 (起,終) 門口缺口。"""
    out, cur = [], x1
    for g1, g2 in sorted(gaps):
        out.append([cur, y, g1, y]); cur = g2
    out.append([cur, y, x2, y])
    return out


def vwall(x, y1, y2, gaps=()):
    out, cur = [], y1
    for g1, g2 in sorted(gaps):
        out.append([x, cur, x, g1]); cur = g2
    out.append([x, cur, x, y2])
    return out


def outer(entrance_gap=None):
    return (hwall(60, 60, 940) + vwall(60, 60, 580) + vwall(940, 60, 580)
            + hwall(580, 60, 940, [entrance_gap] if entrance_gap else []))


floor1 = (outer((470, 530))
          + hwall(270, 60, 940, [(125, 185), (295, 355), (750, 810)])
          + vwall(240, 60, 270) + vwall(410, 60, 270) + vwall(680, 60, 270)
          + hwall(330, 60, 940, [(210, 270), (400, 600), (670, 730)])
          + vwall(310, 330, 580) + vwall(400, 330, 580) + vwall(600, 330, 580)
          + vwall(640, 330, 580) + vwall(760, 330, 580))
# 一樓大廳(400–600)在走廊下方是開放的(頂端牆留缺口)
floor2 = (outer()
          + hwall(270, 60, 940, [(300, 360), (530, 590), (790, 850)])
          + vwall(240, 60, 270, [(140, 200)]) + vwall(430, 60, 270) + vwall(690, 60, 270)
          + hwall(330, 60, 940, [(210, 270), (470, 530), (670, 730)])
          + vwall(310, 330, 580) + vwall(400, 330, 580) + vwall(600, 330, 580)
          + vwall(640, 330, 580) + vwall(760, 330, 580))

nodes = {
    "N1_ENTRANCE": [500, 550], "N1_LOBBY": [500, 300], "N1_CORRIDOR_W": [240, 300],
    "N1_CORRIDOR_E": [700, 300], "N1_ELEVATOR": [700, 450], "N1_STAIRS": [240, 450],
    "N1_SERVICE_DESK": [550, 450], "N1_REGISTRATION": [440, 450], "N1_BILLING": [155, 180],
    "N1_PHARMACY": [325, 180], "N1_RADIOLOGY": [780, 180], "N1_LANDMARK_CLOCK": [500, 370],
    "N2_ELEVATOR": [700, 450], "N2_STAIRS": [240, 450], "N2_CORRIDOR": [500, 300],
    "N2_SERVICE_DESK": [500, 430], "N2_CLINIC": [150, 170], "N2_CLINIC_WAITING": [330, 170],
    "N2_BLOOD_DRAW": [560, 170], "N2_REPORT_WAITING": [640, 170], "N2_LANDMARK_GARDEN": [820, 170],
}
paths = {
    "E01": [[500, 550], [500, 300]],
    "E02": [[500, 300], [500, 450], [550, 450]],
    "E03": [[500, 300], [500, 370]],
    "E04": [[500, 300], [500, 450], [440, 450]],
    "E05": [[500, 300], [240, 300]],
    "E06": [[500, 300], [700, 300]],
    "E07": [[240, 300], [155, 300], [155, 180]],
    "E08": [[240, 300], [325, 300], [325, 180]],
    "E09": [[700, 300], [780, 300], [780, 180]],
    "E10": [[700, 300], [700, 450]],
    "E11": [[240, 300], [240, 450]],
    "E14": [[700, 450], [700, 300], [500, 300]],
    "E15": [[240, 450], [240, 300], [500, 300]],
    "E16": [[500, 300], [500, 430]],
    "E17": [[500, 300], [330, 300], [330, 170]],
    "E18": [[330, 170], [150, 170]],
    "E19": [[500, 300], [560, 300], [560, 170]],
    "E20": [[560, 170], [640, 170]],
    "E21": [[500, 300], [820, 300], [820, 170]],
}

if __name__ == "__main__":
    d = Path(sys.argv[1] if len(sys.argv) > 1 else "mock_data_draft")
    f = d / "hospital_map.json"
    m = json.loads(f.read_text(encoding="utf-8"))
    m["layout"] = {
        "_status": "草稿(D-050)：示意座標、走廊折線與牆壁，只為畫面示意，非真實平面；待小組依 D-019 核對。",
        "floors": {"1F": {"width": W, "height": H, "walls": floor1},
                   "2F": {"width": W, "height": H, "walls": floor2}},
        "nodes": nodes, "paths": paths,
    }
    f.write_text(json.dumps(m, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("已寫入", f)
