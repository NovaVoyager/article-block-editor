// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { h, nextTick, shallowRef } from 'vue'
import { describe, expect, it } from 'vitest'
import LifeGuideSettings from './components/LifeGuideSettings.vue'
import { createLifeGuideAttrs, lifeGuideLabels, type LifeGuideAttrs, type LifeGuideKind } from './editor/life-guide'
import { getLifeGuideLabelDefaults } from './editor/life-guide-copy'

function settings<T extends LifeGuideAttrs>(guide: T) {
  const current = shallowRef(guide)
  const wrapper = mount({ setup: () => () => h(LifeGuideSettings, {
    guide: current.value,
    onPatch: change => { current.value = { ...current.value, ...change } },
  }) })
  const button = (text: string) => wrapper.findAll('button').find(el => el.text() === text)!
  const field = (text: string) => wrapper.findAll('label').find(el => el.find('span').text() === text)!.get('input, textarea')
  return { wrapper, current, button, field }
}

describe('life guide inspector', () => {
  it.each(Object.keys(lifeGuideLabels) as LifeGuideKind[])('shows the configurable English defaults for %s', kind => {
    const { wrapper } = settings(createLifeGuideAttrs(kind))
    const details = wrapper.get('.guide-copy-settings')
    expect(details.get('summary').text()).toBe('显示文案')
    const placeholders = Object.fromEntries(details.findAll('input').map(input => {
      expect(input.element.value).toBe('')
      return [input.attributes('name'), input.attributes('placeholder')]
    }))
    expect(placeholders).toEqual(getLifeGuideLabelDefaults(kind))
    wrapper.unmount()
  })

  it('saves independent overrides and restores the English template when an override is cleared', async () => {
    const { wrapper, current } = settings(createLifeGuideAttrs('interactive_checklist'))
    const labels = wrapper.get('.guide-copy-settings')
    expect(labels.text()).toContain('{checked} 表示已核对项数，{total} 表示总项数。')
    await labels.get('input[name="reset"]').setValue('重新核对')
    const progress = labels.get<HTMLInputElement>('input[name="progress"]')
    await progress.setValue('共 {total} 项，已核对 {checked} 项')
    expect(current.value.labels).toEqual({ reset: '重新核对', progress: '共 {total} 项，已核对 {checked} 项' })
    await progress.setValue('  ')
    expect(current.value.labels).toEqual({ reset: '重新核对' })
    expect(progress.element.value).toBe('')
    expect(progress.attributes('placeholder')).toBe(getLifeGuideLabelDefaults('interactive_checklist').progress)
    wrapper.unmount()
  })

  it('preserves test content and its review when only a reader label changes', async () => {
    const guide = createLifeGuideAttrs('our_tests')
    guide.data.verified = true
    const { wrapper, current } = settings(guide)
    await wrapper.get('.guide-copy-settings input[name="result"]').setValue('测试结果')
    expect(current.value.labels).toEqual({ result: '测试结果' })
    expect(current.value.data).toBe(guide.data)
    expect(current.value.data.verified).toBe(true)
    wrapper.unmount()
  })

  it('keeps descriptions paired with comparison dimensions during reorder, deletion and addition', async () => {
    const guide = createLifeGuideAttrs('method_comparison')
    guide.data.dimensions = ['材质', '成本']
    guide.data.methods = [{ name: 'A', values: ['木', '低'] }, { name: 'B', values: ['玻璃', '高'] }]
    const { wrapper, current, button } = settings(guide)
    await wrapper.get('button[aria-label="下移维度 1"]').trigger('click')
    expect(current.value.data.dimensions).toEqual(['成本', '材质'])
    expect(current.value.data.methods.map(method => method.values)).toEqual([['低', '木'], ['高', '玻璃']])
    await wrapper.get('button[aria-label="删除维度 1"]').trigger('click')
    await button('添加维度').trigger('click')
    expect(current.value.data.methods.map(method => method.values)).toEqual([['木', ''], ['玻璃', '']])
    wrapper.unmount()
  })

  it('places and repositions a hotspot using rendered image percentages', async () => {
    const guide = createLifeGuideAttrs('visual_guide')
    guide.data.image.src = '/fixtures/diagram.png'
    const { wrapper, current, field } = settings(guide)
    const target = wrapper.get('button[aria-label="在图上放置标注"]')
    target.element.getBoundingClientRect = () => ({ left: 20, top: 10, width: 200, height: 100 }) as DOMRect
    async function place(clientX: number, clientY: number) {
      target.element.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1, clientX, clientY }))
      await nextTick()
    }
    await place(70, 85)
    expect(current.value.data.points).toMatchObject([{ x: 25, y: 75 }])
    await field('标注名称').setValue('接缝')
    await wrapper.get('button[aria-label="选择标注 1 以调整位置"]').trigger('click')
    await place(170, 20)
    expect(current.value.data.points).toMatchObject([{ x: 75, y: 10, label: '接缝' }])
    await field('垂直位置 (%)').setValue('125')
    expect(current.value.data.points[0]?.y).toBe(100)
    wrapper.unmount()
  })

  it('keeps nested tasks independently folded when moving or closing a group', async () => {
    const guide = createLifeGuideAttrs('interactive_checklist')
    guide.data.groups = [
      { title: '到家', items: ['钥匙', '钱包'].map(label => ({ label, criterion: '', exception: '' })) },
      { title: '出门', items: [] },
    ]
    const { wrapper, current } = settings(guide)
    const matching = (text: string) => wrapper.findAll('.inspector-item-toggle').find(el => el.text().includes(text))!
    expect(matching('钱包').attributes('aria-expanded')).toBe('false')
    await matching('钱包').trigger('click')
    await matching('钥匙').trigger('click')
    await matching('到家').trigger('click')
    expect(current.value).toBe(guide)
    await wrapper.get('[aria-label="下移分组 1"]').trigger('click')
    expect(matching('到家').attributes('aria-expanded')).toBe('false')
    await matching('到家').trigger('click')
    expect(matching('钥匙').attributes('aria-expanded')).toBe('false')
    expect(matching('钱包').attributes('aria-expanded')).toBe('true')
    expect(matching('出门').attributes('aria-expanded')).toBe('false')
    wrapper.unmount()
  })

  it('edits nested checklist tasks and records the supporting source separately', async () => {
    const { wrapper, current, button, field } = settings(createLifeGuideAttrs('interactive_checklist'))
    await button('添加分组').trigger('click')
    await field('分组名称').setValue('准备')
    await button('添加核对项').trigger('click')
    await field('任务').setValue('核对标签')
    await field('完成判据').setValue('已阅读标签')
    await button('添加来源').trigger('click')
    await field('支持的判断、标注或条目').setValue('准备 / 核对标签')
    expect(current.value.data.groups).toEqual([{ title: '准备', items: [{ label: '核对标签', criterion: '已阅读标签', exception: '' }] }])
    expect(current.value.sources[0]?.supports).toBe('准备 / 核对标签')
    wrapper.unmount()
  })

  it('clears the original-record attestation when reviewed test evidence changes', async () => {
    const guide = createLifeGuideAttrs('our_tests')
    guide.data.verified = true
    const { wrapper, current, button } = settings(guide)
    await button('添加原始记录').trigger('click')
    expect(current.value.data.verified).toBe(false)
    expect(wrapper.get('.guide-test-issues').text()).toContain('请确认已核实实测记录和照片')
    wrapper.unmount()
  })
})
