<script setup lang="ts">
import { ref } from 'vue'
import { safeLifeGuideUrl, type LifeGuideData } from '../editor/life-guide'
import ImageFilePicker from './ImageFilePicker.vue'
import LifeGuideFields from './LifeGuideFields.vue'
import LifeGuideList from './LifeGuideList.vue'

type Figure = LifeGuideData['visual_guide']
type Point = Figure['points'][number]
const props = defineProps<{ data: Figure; readonly?: boolean; canUpload?: boolean; uploading?: boolean }>()
const emit = defineEmits<{ patch: [change: Partial<Figure>]; upload: [files: File[]] }>()
const pointToPosition = ref(-1)
const newPoint = (): Point => ({ label: '', detail: '', limit: '', x: 50, y: 50 })

function setPoints(points: Point[]) {
  pointToPosition.value = -1
  emit('patch', { points })
}
function percent(value: number) {
  return Math.max(0, Math.min(100, Math.round(value * 10) / 10))
}
function placePoint(event: MouseEvent) {
  if (props.readonly) return
  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect()
  if (!rect.width || !rect.height) return
  const x = event.detail ? percent((event.clientX - rect.left) / rect.width * 100) : 50
  const y = event.detail ? percent((event.clientY - rect.top) / rect.height * 100) : 50
  const points = [...props.data.points]
  const selected = points[pointToPosition.value]
  if (selected) points[pointToPosition.value] = { ...selected, x, y }
  else points.push({ ...newPoint(), x, y })
  setPoints(points)
}
function editCoordinate(point: Point, key: 'x' | 'y', event: Event, replace: (value: Point) => void) {
  const input = event.target as HTMLInputElement
  const value = Number.isFinite(input.valueAsNumber) ? percent(input.valueAsNumber) : point[key]
  input.value = String(value)
  replace({ ...point, [key]: value })
}
</script>

<template>
  <ImageFilePicker label="上传图解图片" dropzone :disabled="readonly || !canUpload || uploading" @files="emit('upload', $event)" />
  <LifeGuideFields :value="data.image" :fields="[{ key: 'src', label: '图解图片地址', url: true }, { key: 'alt', label: '图片替代文本' }]"
    @patch="emit('patch', { image: { ...data.image, ...$event } })" />
  <label class="field-label"><span>素材类型</span>
    <select :value="data.image.type" @change="emit('patch', { image: { ...data.image, type: ($event.target as HTMLSelectElement).value as 'photo' | 'diagram' } })">
      <option value="diagram">示意图</option><option value="photo">照片</option>
    </select>
  </label>
  <LifeGuideFields :value="data.image" :fields="[{ key: 'credit', label: '图片来源、授权与署名', multiline: true }]"
    @patch="emit('patch', { image: { ...data.image, ...$event } })" />
  <template v-if="safeLifeGuideUrl(data.image.src, true)">
    <label class="field-label"><span>点击图片时</span>
      <select v-model.number="pointToPosition">
        <option :value="-1">在此处新增标注</option>
        <option v-for="(point, i) in data.points" :key="i" :value="i">调整标注 {{ i + 1 }}{{ point.label ? ' · ' + point.label : '' }} 的位置</option>
      </select>
    </label>
    <div class="guide-position-map">
      <img :src="safeLifeGuideUrl(data.image.src, true)" :alt="data.image.alt" draggable="false" />
      <button class="guide-position-target" type="button" aria-label="在图上放置标注" @click="placePoint" />
      <button v-for="(point, index) in data.points" :key="index" class="guide-position-pin" type="button"
        :style="{ left: point.x + '%', top: point.y + '%' }" :aria-pressed="index === pointToPosition"
        :aria-label="`选择标注 ${index + 1} 以调整位置`" @click="pointToPosition = index">{{ index + 1 }}</button>
    </div>
  </template>
  <LifeGuideList :items="data.points" label="标注" :summary="item => item.label || item.detail"
    :create="newPoint" @update="setPoints" v-slot="{ item, replace }">
    <div class="field-row">
      <label class="field-label"><span>水平位置 (%)</span>
        <input type="number" min="0" max="100" step="0.1" :value="item.x" @change="editCoordinate(item, 'x', $event, replace)" />
      </label>
      <label class="field-label"><span>垂直位置 (%)</span>
        <input type="number" min="0" max="100" step="0.1" :value="item.y" @change="editCoordinate(item, 'y', $event, replace)" />
      </label>
    </div>
    <LifeGuideFields :value="item" :fields="[{ key: 'label', label: '标注名称' }, { key: 'detail', label: '局部说明', multiline: true }, { key: 'limit', label: '适用边界与例外', multiline: true }]"
      @patch="replace({ ...item, ...$event })" />
  </LifeGuideList>
</template>
