<script setup lang="ts">
import { computed } from 'vue'
import type { LifeGuideAttrs } from '../editor/life-guide'
import { getLifeGuideLabelDefaults, normalizeLifeGuideLabels, type LifeGuideLabelKey } from '../editor/life-guide-copy'

const props = defineProps<{ guide: LifeGuideAttrs }>()
const emit = defineEmits<{ update: [labels: Partial<Record<LifeGuideLabelKey, string>>] }>()

const fieldNames: Record<LifeGuideLabelKey, string> = {
  componentName: '组件名称', sources: '来源区标题',
  condition: '适用条件标题', nextStep: '下一步标题', stop: '停止条件标题',
  uncertainHeading: '不确定时的标题', optionFallback: '未命名选项',
  uncertainButton: '不确定按钮', confirmButton: '确认符合条件按钮', declineButton: '不符合或不确定按钮',
  restartButton: '重新选择按钮', uncertainFallback: '未填写不确定提示时的文案',
  pointLabel: '标注按钮的无障碍名称', pointGroup: '标注列表的无障碍名称',
  diagram: '示意图标签', photo: '照片标签', limit: '限制标题',
  dimension: '比较维度标题', allDimensions: '显示全部维度的选项', recommendation: '选择建议标题',
  emptyValue: '空白单元格文案',
  result: '结果标题', limits: '适用范围与局限标题', method: '测试方法展开标题',
  baseline: '基线标题', variable: '变量标题', conditions: '操作条件标题',
  repetitions: '重复次数标题', evidence: '原始记录与照片展开标题',
  criterion: '完成判据标题', exception: '例外情况标题', progress: '核对进度', reset: '重置按钮',
  when: '适用情形标题', steps: '步骤标题', alternative: '替代方法标题', details: '步骤与替代方法展开标题',
}

const tokenHints: Partial<Record<LifeGuideLabelKey, string>> = {
  optionFallback: '{index} 表示选项序号。',
  pointLabel: '{index} 表示标注序号，{label} 表示标注名称。',
  progress: '{checked} 表示已核对项数，{total} 表示总项数。',
}
const fields = computed(() => Object.entries(getLifeGuideLabelDefaults(props.guide.kind)).map(
  ([key, placeholder]) => ({ key: key as LifeGuideLabelKey, placeholder }),
))
const overrides = computed<Partial<Record<LifeGuideLabelKey, string>>>(() => props.guide.labels ?? {})

function edit(key: LifeGuideLabelKey, event: Event) {
  const input = event.target as HTMLInputElement
  const labels = normalizeLifeGuideLabels(props.guide.kind, { ...overrides.value, [key]: input.value }) ?? {}
  input.value = labels[key] ?? ''
  if (input.value !== (overrides.value[key] ?? '')) emit('update', labels)
}
</script>

<template>
  <details class="guide-copy-settings">
    <summary>显示文案</summary>
    <p class="image-upload-help">此处设置当前模块的读者文案。留空时使用输入框中提示的默认英文。</p>
    <label v-for="field in fields" :key="field.key" class="field-label">
      <span>{{ fieldNames[field.key] }}</span>
      <input type="text" :name="field.key" :placeholder="field.placeholder" :value="overrides[field.key] ?? ''"
        @change="edit(field.key, $event)" />
      <small v-if="tokenHints[field.key]" class="image-upload-help">{{ tokenHints[field.key] }}</small>
    </label>
  </details>
</template>

<style>
.article-studio .guide-copy-settings { margin: 14px 0; }
.article-studio .guide-copy-settings summary { cursor: pointer; font-weight: 600; }
</style>
