<template>
  <div
    class="field-item"
    :class="{ active, 'drag-over': dragOver }"
    @click.stop="$emit('click')"
  >
    <!-- 拖拽手柄 -->
    <div
      class="drag-handle"
      draggable="true"
      @dragstart.stop="onDragStart"
      title="拖拽排序"
    >⠿</div>

    <div class="field-body">
      <div class="field-label">
        <span v-if="field.required" class="required">*</span>
        {{ field.label }}
      </div>

    <div class="field-preview">
      <template v-if="['text','phone','email'].includes(field.type)">
        <input type="text" :placeholder="field.placeholder || '请输入'" disabled />
      </template>
      <template v-else-if="field.type === 'textarea'">
        <textarea :placeholder="field.placeholder || '请输入'" disabled rows="3" />
      </template>
      <template v-else-if="field.type === 'number'">
        <input type="text" placeholder="请输入数字" disabled />
      </template>
      <template v-else-if="field.type === 'formula'">
        <input type="text" :placeholder="field.formula ? '= ' + field.formula : '公式计算'" disabled class="formula-preview" />
      </template>
      <template v-else-if="field.type === 'radio'">
        <div v-for="opt in field.options" :key="opt" class="opt-row">
          <input type="radio" disabled /> {{ opt }}
        </div>
      </template>
      <template v-else-if="field.type === 'checkbox'">
        <div v-for="opt in field.options" :key="opt" class="opt-row">
          <input type="checkbox" disabled /> {{ opt }}
        </div>
      </template>
      <template v-else-if="field.type === 'select'">
        <select disabled>
          <option>{{ field.placeholder || '请选择' }}</option>
          <option v-for="opt in field.options" :key="opt">{{ opt }}</option>
        </select>
      </template>
      <template v-else-if="field.type === 'date'">
        <input type="date" disabled />
      </template>
      <template v-else-if="field.type === 'time'">
        <input type="time" disabled />
      </template>
      <template v-else-if="field.type === 'rating'">
        <span v-for="i in field.max" :key="i" class="star">☆</span>
      </template>
      <template v-else-if="field.type === 'upload'">
        <div class="placeholder-box">📎 点击上传图片</div>
      </template>
      <template v-else-if="field.type === 'address'">
        <input type="text" placeholder="省 / 市 / 区" disabled />
      </template>
      <template v-else-if="field.type === 'signature'">
        <div class="placeholder-box">✍️ 手写签名区域</div>
      </template>
      <template v-else-if="field.type === 'matrix'">
        <table class="matrix-table">
          <thead>
            <tr><th></th><th v-for="col in field.cols" :key="col">{{ col }}</th></tr>
          </thead>
          <tbody>
            <tr v-for="row in field.rows" :key="row">
              <td>{{ row }}</td>
              <td v-for="col in field.cols" :key="col"><input type="radio" disabled /></td>
            </tr>
          </tbody>
        </table>
      </template>
    </div>

    <div v-if="field.linkageRules?.length" class="tag-linkage">联动</div>

    <div class="field-actions" v-if="active">
      <button @click.stop="$emit('duplicate')" title="复制">⧉</button>
      <button @click.stop="$emit('remove')" title="删除" class="btn-danger">🗑</button>
    </div>
  </div><!-- field-body -->
  </div>
</template>

<script setup>
const props = defineProps({ field: Object, index: Number, active: Boolean, dragOver: Boolean })
const emit = defineEmits(['click', 'remove', 'duplicate', 'field-dragstart'])

function onDragStart(e) {
  e.dataTransfer.setData('sortField', 'true')
  e.dataTransfer.effectAllowed = 'move'
  emit('field-dragstart')
}
</script>

<style scoped>
.field-item {
  position: relative; padding: 14px 16px;
  border: 2px solid transparent; border-radius: 8px;
  cursor: pointer; transition: border-color 0.15s;
  background: #fafafa;
  display: flex; align-items: flex-start; gap: 8px;
}
.field-item:hover { border-color: #c7d2fe; background: #f8f8ff; }
.field-item.active { border-color: #4f46e5; background: #f0f0ff; }
.field-item.drag-over { border-color: #4f46e5; border-style: dashed; background: #eef2ff; }

.drag-handle {
  color: #ccc; cursor: grab; font-size: 16px; padding: 2px 2px 0;
  user-select: none; flex-shrink: 0; margin-top: 2px;
}
.drag-handle:hover { color: #4f46e5; }
.drag-handle:active { cursor: grabbing; }

.field-body { flex: 1; min-width: 0; }
.field-label { font-size: 14px; font-weight: 500; margin-bottom: 8px; color: #333; }
.required { color: #ef4444; margin-right: 2px; }
.field-preview input, .field-preview textarea, .field-preview select {
  width: 100%; padding: 6px 10px; border: 1px solid #d9d9d9;
  border-radius: 4px; font-size: 13px; background: #fff; color: #999;
}
.field-preview textarea { resize: none; }
.formula-preview { background: #f5f5f5; color: #4f46e5; }
.opt-row { display: flex; align-items: center; gap: 6px; font-size: 13px; margin: 4px 0; color: #555; }
.star { font-size: 20px; color: #facc15; }
.placeholder-box {
  border: 1px dashed #d9d9d9; border-radius: 4px;
  padding: 12px; text-align: center; color: #999; font-size: 13px;
}
.matrix-table { width: 100%; border-collapse: collapse; font-size: 12px; }
.matrix-table th, .matrix-table td { border: 1px solid #e8e8e8; padding: 4px 8px; text-align: center; }
.tag-linkage {
  position: absolute; top: 8px; right: 48px;
  background: #e0e7ff; color: #4f46e5;
  font-size: 11px; padding: 1px 6px; border-radius: 4px;
}
.field-actions { position: absolute; top: 8px; right: 8px; display: flex; gap: 4px; }.field-actions button {
  background: #fff; border: 1px solid #e8e8e8;
  border-radius: 4px; padding: 2px 6px; cursor: pointer; font-size: 13px;
}
.field-actions button:hover { background: #f5f5f5; }
.btn-danger:hover { color: #ef4444; border-color: #ef4444; }
</style>
