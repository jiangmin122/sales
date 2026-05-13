<template>
  <div class="modal-overlay" @click.self="$emit('close')">
    <div class="modal">
      <div class="modal-header">
        <span>表单预览</span>
        <button @click="$emit('close')">✕</button>
      </div>
      <div class="modal-body">
        <div class="preview-form">
          <div class="preview-title">{{ store.formTitle }}</div>
          <div v-if="store.formDesc" class="preview-desc">{{ store.formDesc }}</div>

          <div v-for="field in visibleFields" :key="field.id" class="preview-field">
            <label class="preview-label">
              <span v-if="field.required" class="required">*</span>{{ field.label }}
            </label>

            <template v-if="['text','phone','email'].includes(field.type)">
              <input v-model="formData[field.id]" :placeholder="field.placeholder" @input="onInput" />
            </template>
            <template v-else-if="field.type === 'textarea'">
              <textarea v-model="formData[field.id]" :placeholder="field.placeholder" rows="3" @input="onInput" />
            </template>
            <template v-else-if="field.type === 'number'">
              <input type="number" v-model.number="formData[field.id]" :placeholder="field.placeholder" :readonly="field.readonly" :class="{ 'formula-result': field.readonly }" @input="onInput" />
            </template>
            <template v-else-if="field.type === 'formula'">
              <input type="text" :value="formData[field.id]" readonly placeholder="自动计算" class="formula-result" />
            </template>
            <template v-else-if="field.type === 'radio'">
              <div v-for="opt in field.options" :key="opt" class="opt-row">
                <input type="radio" :name="field.id" :value="opt" v-model="formData[field.id]" @change="onInput" /> {{ opt }}
              </div>
            </template>
            <template v-else-if="field.type === 'checkbox'">
              <div v-for="opt in field.options" :key="opt" class="opt-row">
                <input type="checkbox" :value="opt" v-model="formData[field.id]" @change="onInput" /> {{ opt }}
              </div>
            </template>
            <template v-else-if="field.type === 'select'">
              <select v-model="formData[field.id]" @change="onInput">
                <option value="">{{ field.placeholder || '请选择' }}</option>
                <option v-for="opt in field.options" :key="opt" :value="opt">{{ opt }}</option>
              </select>
            </template>
            <template v-else-if="field.type === 'date'">
              <input type="date" v-model="formData[field.id]" @change="onInput" />
            </template>
            <template v-else-if="field.type === 'time'">
              <input type="time" v-model="formData[field.id]" @change="onInput" />
            </template>
            <template v-else-if="field.type === 'rating'">
              <div class="rating-row">
                <span
                  v-for="i in field.max" :key="i"
                  class="star" :class="{ active: formData[field.id] >= i }"
                  @click="formData[field.id] = i"
                >★</span>
              </div>
            </template>
          </div>

          <button class="submit-btn" @click="handleSubmit">{{ store.formConfig.submitText }}</button>
        </div>

        <!-- 提交成功弹框 -->
        <div v-if="submitted" class="success-overlay">
          <div class="success-box">
            <div class="success-icon">✅</div>
            <div class="success-msg">{{ store.formConfig.successMsg }}</div>
            <button class="btn-close-success" @click="$emit('close')">关闭</button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useDesignerStore } from '../../stores/designer'

defineEmits(['close'])
const store = useDesignerStore()
const formData = ref({})
const fieldVisibility = ref({})
const submitted = ref(false)
const mappedFields = ref(new Set())

const today = new Date().toISOString().slice(0, 10)

// 初始化
store.fields.forEach(f => {
  fieldVisibility.value[f.id] = f.visible !== false
  if (f.type === 'checkbox') formData.value[f.id] = []
  else if (f.type === 'date') formData.value[f.id] = today  // 日期默认今天
  else if (f.type === 'number' && f.defaultValue !== null && f.defaultValue !== undefined) formData.value[f.id] = f.defaultValue
  else formData.value[f.id] = ''
})

const visibleFields = computed(() =>
  store.fields.filter(f => fieldVisibility.value[f.id] !== false)
)

// 初始化完成后立即计算一次公式（日期默认值生效）
onMounted(() => evalFormulas())

function onInput() {
  applyLinkage()
  applyDataMapping()
  evalFormulas()
}

function applyLinkage() {
  store.fields.forEach(field => {
    if (!field.linkageRules?.length) return
    for (const rule of field.linkageRules) {
      if (!rule.sourceFieldId) continue
      const val = formData.value[rule.sourceFieldId]
      const matched = checkCondition(val, rule.operator, rule.value)
      if (matched) {
        if (rule.action === 'show') fieldVisibility.value[field.id] = true
        else if (rule.action === 'hide') fieldVisibility.value[field.id] = false
        else if (rule.action === 'required') field.required = true
        else if (rule.action === 'optional') field.required = false
      } else {
        if (rule.action === 'show') {
          fieldVisibility.value[field.id] = false
          // 隐藏时清空选择类字段的值，避免残留值影响数据映射 key 拼接
          if (['select', 'radio', 'checkbox'].includes(field.type)) {
            formData.value[field.id] = field.type === 'checkbox' ? [] : ''
          }
        } else if (rule.action === 'hide') {
          fieldVisibility.value[field.id] = true
        }
      }
    }
  })
}

function checkCondition(val, op, target) {
  const v = String(val ?? '')
  if (op === 'eq') return v === target
  if (op === 'neq') return v !== target
  if (op === 'contains') return v.includes(target)
  if (op === 'gt') return Number(val) > Number(target)
  if (op === 'lt') return Number(val) < Number(target)
  return false
}

function applyDataMapping() {
  const mappingRules = store.formConfig?.dataMapping || []
  mappingRules.forEach(rule => {
    if (!rule.targetFieldId || !rule.keyFields?.length) return
    const keyParts = rule.keyFields
      .map(fid => String(formData.value[fid] ?? '').trim())
      .filter(v => v !== '')
    if (!keyParts.length) {
      // key 为空，清空目标字段
      formData.value[rule.targetFieldId] = ''
      mappedFields.value.delete(rule.targetFieldId)
      return
    }
    const key = keyParts.join('-')
    const match = rule.mappings.find(m => m.key === key)
    if (match !== undefined && match.value !== null && match.value !== undefined) {
      formData.value[rule.targetFieldId] = match.value
      mappedFields.value.add(rule.targetFieldId)
    } else {
      // 没匹配到，清空目标字段
      formData.value[rule.targetFieldId] = ''
      mappedFields.value.delete(rule.targetFieldId)
    }
  })
}

function evalFormulas() {
  store.fields.filter(f => f.formula && !mappedFields.value.has(f.id)).forEach(f => {
    try {
      // 将 {fieldId} 替换为实际值（日期字段用单引号包裹，数字字段转数值）
      let expr = f.formula.replace(/\{([\w]+)\}/g, (_, id) => {
        const refField = store.fields.find(ff => ff.id === id)
        const val = formData.value[id]
        if (refField?.type === 'date') return `'${val || ''}'`
        return Number(val ?? 0)
      })
      // 将公式里手写的双引号日期字符串统一转为单引号，避免 Function 构造器解析出错
      expr = expr.replace(/"([^"]*)"/g, (_, s) => `'${s}'`)

      // 注入日期函数后用 Function 构造器执行，避免污染全局
      const result = new Function(
        'TODAY', 'DATEDIFF', 'YEAR', 'MONTH', 'DAY', 'DATEFORMAT', 'IF',
        `"use strict"; return (${expr})`
      )(
        // TODAY() → 今天日期字符串
        () => new Date().toISOString().slice(0, 10),
        // DATEDIFF(a, b) → 天数差（a - b）
        (a, b) => {
          const da = new Date(a), db = new Date(b)
          if (isNaN(da) || isNaN(db)) return ''
          return Math.round((da - db) / 86400000)
        },
        // YEAR / MONTH / DAY
        (d) => { const dt = new Date(d); return isNaN(dt) ? '' : dt.getFullYear() },
        (d) => { const dt = new Date(d); return isNaN(dt) ? '' : dt.getMonth() + 1 },
        (d) => { const dt = new Date(d); return isNaN(dt) ? '' : dt.getDate() },
        // DATEFORMAT(d, fmt) 支持 YYYY MM DD
        (d, fmt) => {
          const dt = new Date(d)
          if (isNaN(dt)) return ''
          return (fmt || 'YYYY-MM-DD')
            .replace('YYYY', dt.getFullYear())
            .replace('MM', String(dt.getMonth() + 1).padStart(2, '0'))
            .replace('DD', String(dt.getDate()).padStart(2, '0'))
        },
        // IF(cond, a, b)
        (cond, a, b) => cond ? a : b
      )

      // 数字结果保留2位小数
      formData.value[f.id] = typeof result === 'number'
        ? parseFloat(result.toFixed(2))
        : (result ?? '')
    } catch {
      formData.value[f.id] = '计算错误'
    }
  })
}

function handleSubmit() {
  // 校验可见的必填字段
  const missing = store.fields
    .filter(f => fieldVisibility.value[f.id] !== false && f.required)
    .filter(f => {
      const val = formData.value[f.id]
      return val === undefined || val === null || val === '' ||
        (Array.isArray(val) && val.length === 0)
    })
    .map(f => f.label)

  if (missing.length) {
    alert(`以下必填项未填写：\n${missing.join('、')}`)
    return
  }

  submitted.value = true
}
</script>

<style scoped>
.modal-overlay {
  position: fixed; inset: 0; background: rgba(0,0,0,0.4);
  display: flex; align-items: center; justify-content: center; z-index: 1000;
}
.modal {
  background: #fff; border-radius: 10px; width: 600px; max-height: 85vh;
  display: flex; flex-direction: column; overflow: hidden;
  position: relative;
}
.modal-header {
  display: flex; justify-content: space-between; align-items: center;
  padding: 14px 20px; border-bottom: 1px solid #e8e8e8; font-weight: 600;
}
.modal-header button { background: none; border: none; cursor: pointer; font-size: 16px; color: #999; }
.modal-body { overflow-y: auto; padding: 20px; }
.preview-form { max-width: 520px; margin: 0 auto; }
.preview-title { font-size: 20px; font-weight: 600; margin-bottom: 6px; }
.preview-desc { font-size: 13px; color: #888; margin-bottom: 20px; }
.preview-field { margin-bottom: 18px; }
.preview-label { display: block; font-size: 14px; font-weight: 500; margin-bottom: 6px; }
.required { color: #ef4444; margin-right: 2px; }
.preview-field input[type="text"],
.preview-field input[type="number"],
.preview-field input[type="date"],
.preview-field input[type="time"],
.preview-field textarea,
.preview-field select {
  width: 100%; padding: 8px 10px; border: 1px solid #d9d9d9; border-radius: 6px; font-size: 14px;
}
.formula-result { background: #f5f5f5; color: #4f46e5; font-weight: 500; }
.opt-row { display: flex; align-items: center; gap: 8px; font-size: 14px; margin: 5px 0; }
.rating-row { display: flex; gap: 4px; }
.star { font-size: 24px; color: #d9d9d9; cursor: pointer; }
.star.active { color: #facc15; }
.submit-btn {
  width: 100%; padding: 10px; background: #4f46e5; color: #fff;
  border: none; border-radius: 6px; font-size: 15px; cursor: pointer; margin-top: 10px;
}
.submit-btn:hover { background: #4338ca; }

.success-overlay {
  position: absolute; inset: 0; background: rgba(255,255,255,0.95);
  display: flex; align-items: center; justify-content: center;
  border-radius: 10px;
}
.success-box { text-align: center; padding: 40px 20px; }
.success-icon { font-size: 48px; margin-bottom: 16px; }
.success-msg { font-size: 16px; color: #333; margin-bottom: 24px; }
.btn-close-success {
  padding: 8px 32px; background: #4f46e5; color: #fff;
  border: none; border-radius: 6px; font-size: 14px; cursor: pointer;
}
.btn-close-success:hover { background: #4338ca; }
</style>
