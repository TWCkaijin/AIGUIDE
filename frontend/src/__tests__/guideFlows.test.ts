// D-076：TC-GUIDE-01 流程推算
import { describe, expect, it } from 'vitest'
import { buildFlows } from '../guideFlows'

const s = (id: string, name: string, requires: string[], when: string) => ({ id, name, station: `ST_${id}`, requires, when })

const STEPS = [
  s('REG', '掛號報到', [], 'purpose:regular'),
  s('CONSULT', '看診', ['REG'], 'purpose:regular'),
  s('BLOOD', '抽血', ['CONSULT'], 'order:EXAM_BLOOD'),
  s('REPORT', '等待報告', ['BLOOD'], 'order:EXAM_BLOOD'),
  s('BILL', '批價繳費', ['CONSULT'], 'purpose:regular'),
  s('PHARM', '領藥', ['BILL'], 'purpose:regular'),
  s('CK_REG', '健康檢查報到', [], 'purpose:checkup'),
  s('CK_A', '健檢抽血', ['CK_REG'], 'purpose:checkup'),
  s('CK_B', '健檢心電圖', ['CK_REG'], 'purpose:checkup'),
  s('CK_R', '報告解說', ['CK_A', 'CK_B'], 'purpose:checkup'),
  s('MIL', '兵役體檢', [], 'purpose:military'),
  s('MORGUE', '前往太平間', [], 'purpose:morgue'),
]

describe('buildFlows', () => {
  it('依目的分組、依前置步驟排站序，順序固定且不含太平間', () => {
    const flows = buildFlows(STEPS)
    expect(flows.map((f) => f.label)).toEqual(['一般門診', '自費健康檢查', '兵役體檢'])
    const reg = flows[0]
    expect(reg.summary).toEqual(['掛號報到', '看診', '批價繳費', '領藥'])
    expect(reg.stages[2].main.map((x) => x.name)).toEqual(['批價繳費'])
    expect(reg.stages[2].conditional.map((x) => x.name)).toEqual(['抽血'])
    expect(reg.stages[3].conditional.map((x) => x.name)).toEqual(['等待報告'])
  })

  it('同一站序多個步驟標示順序不限', () => {
    const ck = buildFlows(STEPS)[1]
    expect(ck.stages[1].main.map((x) => x.name)).toEqual(['健檢抽血', '健檢心電圖'])
    expect(ck.stages[1].anyOrder).toBe(true)
    expect(ck.summary).toEqual(['健康檢查報到', '健檢抽血、健檢心電圖', '報告解說'])
  })

  it('always 步驟歸入一般門診', () => {
    const flows = buildFlows([s('A', '甲', [], 'always'), s('B', '乙', ['A'], 'order:X')])
    expect(flows).toHaveLength(1)
    expect(flows[0].summary).toEqual(['甲'])
    expect(flows[0].stages[1].conditional.map((x) => x.name)).toEqual(['乙'])
  })
})
