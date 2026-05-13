<template>
  <div class="modal-overlay" @click.self="$emit('close')">
    <div class="modal">
      <div class="modal-header">
        <span>数据映射配置</span>
        <button @click="$emit('close')">✕</button>
      </div>
      <div class="modal-body">
        <div class="tip-box">
          配置后，当用户选择特定组合时，目标字段自动填入对应值。
          适合"姓名+医院 → 上月库存固定值"这类场景。
        </div>

        <!-- 映射规则列表 -->
        <div v-for="(rule, ri) in rules" :key="ri" class="rule-card">
          <div class="rule-header">
            规则 {{ ri + 1 }}
            <button class="btn-remove" @click="rules.splice(ri, 1)">✕</button>
          </div>

          <!-- 键字段（触发条件） -->
          <div class="sub-title">触发条件（选择哪些字段的值作为 key）</div>
          <div class="key-fields">
            <div v-for="(kf, ki) in rule.keyFields" :key="ki" class="key-field-row">
              <select v-model="rule.keyFields[ki]">
                <option value="">请选择字段</option>
                <option v-for="f in selectableFields" :key="f.id" :value="f.id">{{ f.label }}</option>
              </select>
              <button @click="rule.keyFields.splice(ki, 1)">🗑</button>
            </div>
            <button class="btn-add-small" @click="rule.keyFields.push('')">+ 添加触发字段</button>
          </div>

          <!-- 目标字段 -->
          <div class="sub-title" style="margin-top:10px">目标字段（自动填入值的字段）</div>
          <select v-model="rule.targetFieldId">
            <option value="">请选择目标字段</option>
            <option v-for="f in numberFields" :key="f.id" :value="f.id">{{ f.label }}</option>
          </select>

          <!-- 映射表 -->
          <div class="sub-title" style="margin-top:10px">映射表（key = 触发字段值用"-"拼接，value = 填入值）</div>
          <div v-for="(row, mi) in rule.mappings" :key="mi" class="mapping-row">
            <input v-model="row.key" placeholder="如: 张三-医院1-1" />
            <span>=</span>
            <input v-model.number="row.value" type="number" placeholder="如: 300" style="width:100px" />
            <button @click="rule.mappings.splice(mi, 1)">🗑</button>
          </div>
          <button class="btn-add-small" @click="rule.mappings.push({ key: '', value: null })">+ 添加映射行</button>

          <!-- 批量导入 -->
          <div class="sub-title" style="margin-top:10px">批量导入（每行一条，格式：key=value）</div>
          <textarea
            v-model="rule.batchText"
            rows="5"
            placeholder="张三-医院1-1=300&#10;张三-医院1-2=250&#10;李四-医院2-1=400"
            @blur="parseBatch(rule)"
          />
        </div>

        <button class="btn-add" @click="addRule">+ 添加映射规则</button>
      </div>
      <div class="modal-footer">
        <button class="btn-cancel" @click="$emit('close')">取消</button>
        <button class="btn-submit" @click="save">保存</button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useDesignerStore } from '../../stores/designer'

const emit = defineEmits(['close'])
const store = useDesignerStore()

// 可作为 key 的字段（下拉/单选）
const selectableFields = computed(() =>
  store.fields.filter(f => ['select', 'radio'].includes(f.type))
)
// 可作为目标的字段（数字）
const numberFields = computed(() =>
  store.fields.filter(f => f.type === 'number')
)

// 初始化已有规则
const rules = ref(
  (store.formConfig.dataMapping || []).map(r => ({
    ...r,
    batchText: r.mappings.map(m => `${m.key}=${m.value}`).join('\n')
  }))
)

function addRule() {
  rules.value.push({
    keyFields: [''],
    targetFieldId: '',
    mappings: [],
    batchText: ''
  })
}

function parseBatch(rule) {
  if (!rule.batchText.trim()) return
  const lines = rule.batchText.trim().split('\n')
  const parsed = lines
    .map(l => l.trim())
    .filter(l => l.includes('='))
    .map(l => {
      const idx = l.lastIndexOf('=')
      return { key: l.slice(0, idx).trim(), value: Number(l.slice(idx + 1).trim()) }
    })
    .filter(r => r.key && !isNaN(r.value))

  // 合并到 mappings，去重
  const existing = new Map(rule.mappings.map(m => [m.key, m.value]))
  parsed.forEach(p => existing.set(p.key, p.value))
  rule.mappings = Array.from(existing.entries()).map(([key, value]) => ({ key, value }))
}

function save() {
  rules.value.forEach(r => parseBatch(r))
  store.formConfig.dataMapping = rules.value.map(r => ({
    keyFields: r.keyFields.filter(Boolean),
    targetFieldId: r.targetFieldId,
    mappings: r.mappings
  }))
  alert('数据映射已保存，记得点「保存」按钮保存整个表单')
  emit('close')
}
</script>

<style scoped>
.modal-overlay {
  position: fixed; inset: 0; background: rgba(0,0,0,0.4);
  display: flex; align-items: center; justify-content: center; z-index: 1000;
}
.modal {
  background: #fff; border-radius: 10px; width: 640px; max-height: 85vh;
  display: flex; flex-direction: column; overflow: hidden;
}
.modal-header {
  display: flex; justify-content: space-between; align-items: center;
  padding: 14px 20px; border-bottom: 1px solid #e8e8e8; font-weight: 600;
}
.modal-header button { background: none; border: none; cursor: pointer; font-size: 16px; color: #999; }
.modal-body { overflow-y: auto; padding: 20px; display: flex; flex-direction: column; gap: 12px; }
.modal-footer { display: flex; justify-content: flex-end; gap: 8px; padding: 14px 20px; border-top: 1px solid #e8e8e8; }

.tip-box { background: #f0f0ff; border-radius: 6px; padding: 10px 14px; font-size: 13px; color: #555; }

.rule-card { border: 1px solid #e0e7ff; border-radius: 8px; padding: 14px; background: #fafafe; }
.rule-header { display: flex; justify-content: space-between; font-size: 13px; font-weight: 600; color: #4f46e5; margin-bottom: 10px; }
.btn-remove { background: none; border: none; cursor: pointer; color: #999; }
.btn-remove:hover { color: #ef4444; }

.sub-title { font-size: 12px; color: #888; margin-bottom: 6px; }

.key-fields { display: flex; flex-direction: column; gap: 6px; }
.key-field-row { display: flex; gap: 6px; align-items: center; }
.key-field-row select { flex: 1; padding: 5px 8px; border: 1px solid #d9d9d9; border-radius: 4px; font-size: 13px; }
.key-field-row button { background: none; border: none; cursor: pointer; color: #999; }

select { width: 100%; padding: 6px 8px; border: 1px solid #d9d9d9; border-radius: 4px; font-size: 13px; }

.mapping-row { display: flex; align-items: center; gap: 6px; margin-bottom: 6px; }
.mapping-row input { flex: 1; padding: 5px 8px; border: 1px solid #d9d9d9; border-radius: 4px; font-size: 13px; }
.mapping-row span { color: #999; }
.mapping-row button { background: none; border: none; cursor: pointer; color: #999; }
.mapping-row button:hover { color: #ef4444; }

textarea { width: 100%; padding: 8px; border: 1px solid #d9d9d9; border-radius: 4px; font-size: 12px; font-family: monospace; resize: vertical; }

.btn-add-small {
  background: none; border: 1px dashed #d9d9d9; border-radius: 4px;
  padding: 3px 10px; font-size: 12px; cursor: pointer; color: #666; margin-top: 4px;
}
.btn-add-small:hover { border-color: #4f46e5; color: #4f46e5; }
.btn-add {
  width: 100%; padding: 8px; border: 1px dashed #d9d9d9;
  border-radius: 6px; background: none; cursor: pointer; font-size: 13px; color: #666;
}
.btn-add:hover { border-color: #4f46e5; color: #4f46e5; }
.btn-cancel { padding: 7px 20px; border: 1px solid #d9d9d9; border-radius: 6px; background: #fff; cursor: pointer; font-size: 13px; }
.btn-submit { padding: 7px 20px; background: #4f46e5; color: #fff; border: none; border-radius: 6px; cursor: pointer; font-size: 13px; }
.btn-submit:hover { background: #4338ca; }
</style>
