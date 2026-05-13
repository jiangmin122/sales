<template>
  <aside class="component-panel">
    <div class="panel-title">组件库</div>
    <div v-for="group in FIELD_GROUPS" :key="group.name" class="field-group">
      <div class="group-name">{{ group.name }}</div>
      <div class="field-list">
        <div
          v-for="type in group.types"
          :key="type"
          class="field-item"
          draggable="true"
          @dragstart="onDragStart($event, type)"
        >
          <span class="field-icon">{{ FIELD_ICONS[type] }}</span>
          <span>{{ FIELD_LABELS[type] }}</span>
        </div>
      </div>
    </div>
  </aside>
</template>

<script setup>
import { FIELD_LABELS, FIELD_GROUPS } from '../../stores/designer'

const FIELD_ICONS = {
  text: '📝', textarea: '📄', number: '🔢', radio: '🔘', checkbox: '☑️',
  select: '📋', date: '📅', time: '⏰', phone: '📱', email: '✉️',
  rating: '⭐', matrix: '📊', upload: '📎', signature: '✍️',
  address: '📍', formula: '🧮'
}

function onDragStart(e, type) {
  e.dataTransfer.setData('fieldType', type)
}
</script>

<style scoped>
.component-panel {
  width: 200px; min-width: 200px;
  background: #fff; border-right: 1px solid #e8e8e8;
  overflow-y: auto; padding: 12px 0;
}
.panel-title { font-size: 13px; font-weight: 600; color: #333; padding: 0 12px 8px; }
.group-name { font-size: 11px; color: #999; padding: 8px 12px 4px; }
.field-list { display: flex; flex-direction: column; gap: 2px; padding: 0 8px; }
.field-item {
  display: flex; align-items: center; gap: 8px;
  padding: 7px 10px; border-radius: 6px; cursor: grab;
  font-size: 13px; color: #444; transition: background 0.15s;
}
.field-item:hover { background: #f0f0ff; color: #4f46e5; }
.field-icon { font-size: 14px; }
</style>
