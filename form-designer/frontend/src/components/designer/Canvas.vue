<template>
  <main class="canvas" @dragover.prevent @drop="onDrop">
    <div class="form-header">
      <div class="form-title">{{ store.formTitle }}</div>
      <div v-if="store.formDesc" class="form-desc">{{ store.formDesc }}</div>
    </div>

    <div class="fields-area" v-if="store.fields.length">
      <FieldItem
        v-for="(field, index) in store.fields"
        :key="field.id"
        :field="field"
        :index="index"
        :active="store.activeFieldId === field.id"
        :dragOver="dragOverIndex === index"
        @click="store.selectField(field.id)"
        @remove="store.removeField(field.id)"
        @duplicate="store.duplicateField(field.id)"
        @field-dragstart="onFieldDragStart(index)"
        @dragover.prevent="onFieldDragOver(index)"
        @drop.stop="onFieldDrop($event, index)"
        @dragleave="onFieldDragLeave"
      />
    </div>

    <div v-else class="empty-hint">
      <span>← 从左侧拖拽组件到此处</span>
    </div>
  </main>
</template>

<script setup>
import { ref } from 'vue'
import { useDesignerStore } from '../../stores/designer'
import FieldItem from './FieldItem.vue'

const store = useDesignerStore()
const draggingIndex = ref(-1)   // 画布内正在拖拽的字段索引
const dragOverIndex = ref(-1)   // 当前悬停的目标索引

function onFieldDragStart(index) {
  draggingIndex.value = index
}

function onFieldDragOver(index) {
  if (draggingIndex.value !== -1) {
    dragOverIndex.value = index
  }
}

function onFieldDragLeave() {
  // 不立即清除，避免闪烁，drop 时清除
}

function onFieldDrop(e, toIndex) {
  const fieldType = e.dataTransfer.getData('fieldType')
  const isSorting = e.dataTransfer.getData('sortField') === 'true'
  if (fieldType) {
    store.addField(fieldType, toIndex + 1)
  } else if (isSorting && draggingIndex.value !== -1) {
    store.moveField(draggingIndex.value, toIndex)
  }
  draggingIndex.value = -1
  dragOverIndex.value = -1
}

function onDrop(e) {
  // 拖到空白区域（非字段上）
  const fieldType = e.dataTransfer.getData('fieldType')
  if (fieldType) store.addField(fieldType)
  draggingIndex.value = -1
  dragOverIndex.value = -1
}
</script>

<style scoped>
.canvas {
  flex: 1; overflow-y: auto; padding: 24px;
  display: flex; flex-direction: column; align-items: center;
  background: #f5f6fa;
}
.form-header {
  width: 100%; max-width: 680px;
  background: #4f46e5; color: #fff;
  border-radius: 8px 8px 0 0; padding: 20px 24px;
}
.form-title { font-size: 20px; font-weight: 600; }
.form-desc { font-size: 13px; margin-top: 6px; opacity: 0.85; }
.fields-area {
  width: 100%; max-width: 680px; background: #fff;
  border-radius: 0 0 8px 8px; padding: 16px;
  display: flex; flex-direction: column; gap: 4px; min-height: 200px;
}
.empty-hint {
  width: 100%; max-width: 680px; background: #fff;
  border-radius: 0 0 8px 8px; min-height: 300px;
  display: flex; align-items: center; justify-content: center;
  color: #bbb; font-size: 14px; border: 2px dashed #e0e0e0;
}
</style>
