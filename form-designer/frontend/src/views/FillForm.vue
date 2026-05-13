<template>
  <div class="fill-page">
    <div v-if="loading" class="tip">加载中...</div>
    <div v-else-if="error" class="tip error">{{ error }}</div>

    <template v-else-if="!submitted">
      <div class="fill-header">
        <div class="fill-title">{{ form.title }}</div>
        <div v-if="form.desc" class="fill-desc">{{ form.desc }}</div>
      </div>

      <div class="fill-body">
        <div v-for="field in visibleFields" :key="field.id" class="fill-field">
          <label class="fill-label">
            <span v-if="field.required" class="required">*</span>{{ field.label }}
          </label>

          <template v-if="['text','phone','email'].includes(field.type)">
            <input v-model="formData[field.id]" :placeholder="field.placeholder" @input="onInput" />
          </template>
          <template v-else-if="field.type === 'textarea'">
            <textarea v-model="formData[field.id]" :placeholder="field.placeholder" rows="4" @input="onInput" />
          </template>
          <template v-else-if="field.type === 'number'">
            <input type="number" v-model.number="formData[field.id]" :placeholder="field.placeholder" :readonly="field.readonly" :class="{ 'readonly-field': field.readonly }" @input="onInput" />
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
                @click="formData[field.id] = i; onInput()"
              >★</span>
            </div>
          </template>
          <template v-else-if="field.type === 'address'">
            <input type="text" v-model="formData[field.id]" placeholder="省 / 市 / 区" />
          </template>
        </div>

        <button class="submit-btn" :disabled="submitting" @click="handleSubmit">
          {{ submitting ? '提交中...' : form.config?.submitText || '提交' }}
        </button>
      </div>
    </template>

    <!-- 提交成功 -->
    <div v-else class="success-page">
      <div class="success-icon">✅</div>
      <div class="success-msg">{{ form.config?.successMsg || '提交成功，感谢您的填写！' }}</div>

      <!-- 本次填写内容 -->
      <div class="summary-card">
        <div class="summary-title">📋 本次填写内容</div>
        <table class="summary-table">
          <tbody>
            <tr v-for="field in submittedFields" :key="field.id">
              <td class="field-name">{{ field.label }}</td>
              <td class="field-value">{{ formatSubmittedVal(submittedData[field.id]) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import axios from '../api.js'

const route = useRoute()
const form = ref(null)
const loading = ref(true)
const error = ref('')
const submitted = ref(false)
const submitting = ref(false)
const formData = ref({})
const fieldVisibility = ref({})
const mappedFields = ref(new Set())
const submittedData = ref({})   // 保存本次提交的数据快照
const submittedFields = ref([]) // 本次提交时可见的字段列表

const today = new Date().toISOString().slice(0, 10)

onMounted(async () => {
  try {
    const res = await axios.get('/api/forms/' + route.params.id)
    form.value = res.data

    if (form.value.status !== 'active') {
      error.value = '该表单暂未开放填写'
      return
    }

    // 初始化字段数据
    form.value.fields.forEach(f => {
      fieldVisibility.value[f.id] = f.visible !== false
      if (f.type === 'checkbox') formData.value[f.id] = []
      else if (f.type === 'date') formData.value[f.id] = today
      else if (f.type === 'number' && f.defaultValue !== null && f.defaultValue !== undefined) formData.value[f.id] = f.defaultValue
      else formData.value[f.id] = ''
    })

    evalFormulas()
  } catch {
    error.value = '表单加载失败，请检查链接是否正确'
  } finally {
    loading.value = false
  }
})

const visibleFields = computed(() =>
  (form.value?.fields || []).filter(f => fieldVisibility.value[f.id] !== false)
)

function onInput() {
  applyLinkage()   // 内部调用 applyDataMapping
  evalFormulas()   // 跳过已映射字段
}

function applyLinkage() {
  form.value.fields.forEach(field => {
    for (const rule of (field.linkageRules || [])) {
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
          // 隐藏时清空选择类字段，避免残留值影响数据映射 key 拼接
          if (['select', 'radio', 'checkbox'].includes(field.type)) {
            formData.value[field.id] = field.type === 'checkbox' ? [] : ''
          }
        } else if (rule.action === 'hide') {
          fieldVisibility.value[field.id] = true
        }
      }
    }
  })
  applyDataMapping()
}

function applyDataMapping() {
  const mappingRules = form.value.config?.dataMapping || []
  mappingRules.forEach(rule => {
    if (!rule.targetFieldId || !rule.keyFields?.length) return
    const keyParts = rule.keyFields
      .map(fid => String(formData.value[fid] ?? '').trim())
      .filter(v => v !== '')
    if (!keyParts.length) {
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
      formData.value[rule.targetFieldId] = ''
      mappedFields.value.delete(rule.targetFieldId)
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

function evalFormulas() {
  if (!form.value) return
  form.value.fields.filter(f => f.formula && !mappedFields.value.has(f.id)).forEach(f => {
    try {
      let expr = f.formula.replace(/\{([\w]+)\}/g, (_, id) => {
        const refField = form.value.fields.find(ff => ff.id === id)
        const val = formData.value[id]
        if (refField?.type === 'date') return `'${val || ''}'`
        return Number(val ?? 0)
      })
      expr = expr.replace(/"([^"]*)"/g, (_, s) => `'${s}'`)

      const result = new Function(
        'TODAY', 'DATEDIFF', 'YEAR', 'MONTH', 'DAY', 'DATEFORMAT', 'IF',
        `"use strict"; return (${expr})`
      )(
        () => new Date().toISOString().slice(0, 10),
        (a, b) => { const da = new Date(a), db = new Date(b); return isNaN(da)||isNaN(db) ? '' : Math.round((da-db)/86400000) },
        (d) => { const dt = new Date(d); return isNaN(dt) ? '' : dt.getFullYear() },
        (d) => { const dt = new Date(d); return isNaN(dt) ? '' : dt.getMonth() + 1 },
        (d) => { const dt = new Date(d); return isNaN(dt) ? '' : dt.getDate() },
        (d, fmt) => { const dt = new Date(d); if(isNaN(dt)) return ''; return (fmt||'YYYY-MM-DD').replace('YYYY',dt.getFullYear()).replace('MM',String(dt.getMonth()+1).padStart(2,'0')).replace('DD',String(dt.getDate()).padStart(2,'0')) },
        (cond, a, b) => cond ? a : b
      )
      formData.value[f.id] = typeof result === 'number'
        ? parseFloat(result.toFixed(2))
        : (result ?? '')
    } catch { formData.value[f.id] = '计算错误' }
  })
}

async function handleSubmit() {
  const missing = form.value.fields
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

  submitting.value = true
  try {
    await axios.post(`/api/forms/${route.params.id}/submit`, formData.value)
    // 保存本次填写快照（只保留可见字段）
    submittedData.value = { ...formData.value }
    submittedFields.value = form.value.fields.filter(
      f => fieldVisibility.value[f.id] !== false && f.type !== 'formula' || f.type === 'formula'
    )
    submitted.value = true
  } catch (e) {
    alert(e.response?.data?.error || '提交失败，请重试')
  } finally {
    submitting.value = false
  }
}

// ---- 汇总报表 ----
const summary = ref(null)
const summaryName = ref('')

// 根据表单字段 label 找 id（硬编码字段名，兼容性强）
const fieldIds = computed(() => {
  const fields = form.value?.fields || []
  const find = (label) => fields.find(f => f.label === label)?.id
  return {
    name:  fields.find(f => f.type === 'select' && f.label === '姓名')?.id,
    stock: find('上月库存'),
    sold:  find('至今估销'),
    avg:   find('均销')
  }
})

// 找医院字段（联动显示的那个有值的）
function getHospital(data) {
  const fields = form.value?.fields || []
  const hospitalFields = fields.filter(f => f.label === '医院')
  for (const f of hospitalFields) {
    if (data[f.id]) return data[f.id]
  }
  return '-'
}

const totalStock = computed(() => {
  if (!summary.value) return '-'
  const id = fieldIds.value.stock
  const sum = summary.value.rows.reduce((acc, r) => acc + (Number(r.data[id]) || 0), 0)
  return parseFloat(sum.toFixed(2))
})

const totalSold = computed(() => {
  if (!summary.value) return '-'
  const id = fieldIds.value.sold
  const sum = summary.value.rows.reduce((acc, r) => acc + (Number(r.data[id]) || 0), 0)
  return parseFloat(sum.toFixed(2))
})

const totalAvg = computed(() => {
  if (!summary.value || !summary.value.rows.length) return '-'
  const id = fieldIds.value.avg
  const sum = summary.value.rows.reduce((acc, r) => acc + (Number(r.data[id]) || 0), 0)
  return parseFloat((sum / summary.value.rows.length).toFixed(2))
})

async function loadSummary() {
  const nameId = fieldIds.value.name
  const nameVal = nameId ? formData.value[nameId] : ''
  if (!nameVal) return
  summaryName.value = nameVal
  try {
    const res = await axios.get(
      `/api/forms/${route.params.id}/summary`,
      { params: { nameFieldId: nameId, nameValue: nameVal } }
    )
    summary.value = res.data
  } catch { /* 汇总加载失败不影响提交成功展示 */ }
}

function formatSubmittedVal(val) {
  if (val === undefined || val === null || val === '') return '-'
  if (Array.isArray(val)) return val.join('、') || '-'
  return String(val)
}

function formatTime(iso) {
  if (!iso) return '-'
  const d = new Date(iso)
  const pad = n => String(n).padStart(2, '0')
  return `${d.getMonth()+1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}
</script>

<style scoped>
/* ── 基础 ── */
.fill-page {
  min-height: 100vh;
  background: #f5f6fa;
  padding-bottom: env(safe-area-inset-bottom, 24px);
}

/* ── 顶部 header ── */
.fill-header {
  background: #4f46e5;
  color: #fff;
  padding: 28px 20px 22px;
  text-align: center;
}
.fill-title {
  font-size: clamp(18px, 5vw, 24px);
  font-weight: 700;
  line-height: 1.4;
  word-break: break-word;
}
.fill-desc {
  font-size: 14px;
  margin-top: 8px;
  opacity: 0.85;
  line-height: 1.6;
}

/* ── 表单主体 ── */
.fill-body {
  max-width: 640px;
  margin: 16px auto;
  background: #fff;
  border-radius: 12px;
  padding: 20px 16px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.06);
}

/* ── 字段 ── */
.fill-field { margin-bottom: 20px; }
.fill-label {
  display: block;
  font-size: 15px;
  font-weight: 500;
  margin-bottom: 8px;
  color: #222;
  line-height: 1.5;
}
.required { color: #ef4444; margin-right: 3px; }

/* 统一输入控件 — 16px 防 iOS 自动缩放 */
.fill-field input[type="text"],
.fill-field input[type="number"],
.fill-field input[type="date"],
.fill-field input[type="time"],
.fill-field textarea,
.fill-field select {
  width: 100%;
  padding: 12px 14px;
  border: 1.5px solid #e0e0e0;
  border-radius: 10px;
  font-size: 16px;
  color: #222;
  background: #fff;
  box-sizing: border-box;
  transition: border-color 0.15s, box-shadow 0.15s;
  -webkit-appearance: none;
  appearance: none;
}
.fill-field input:focus,
.fill-field textarea:focus,
.fill-field select:focus {
  outline: none;
  border-color: #4f46e5;
  box-shadow: 0 0 0 3px rgba(79, 70, 229, 0.12);
}
.fill-field textarea { resize: vertical; min-height: 96px; }

/* select 箭头 */
.fill-field select {
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' viewBox='0 0 12 8'%3E%3Cpath d='M1 1l5 5 5-5' stroke='%23999' stroke-width='1.5' fill='none' stroke-linecap='round'/%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 14px center;
  padding-right: 36px;
}

.formula-result {
  background: #f5f5f5 !important;
  color: #4f46e5 !important;
  font-weight: 500;
}
.readonly-field {
  background: #f5f5f5 !important;
  color: #888 !important;
  cursor: not-allowed;
}

/* 单选 / 多选 */
.opt-row {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 15px;
  padding: 10px 14px;
  margin: 6px 0;
  border: 1.5px solid #e0e0e0;
  border-radius: 10px;
  cursor: pointer;
  transition: border-color 0.15s, background 0.15s;
  user-select: none;
}
.opt-row:has(input:checked) {
  border-color: #4f46e5;
  background: #f0f0ff;
}
.opt-row input[type="radio"],
.opt-row input[type="checkbox"] {
  width: 18px;
  height: 18px;
  accent-color: #4f46e5;
  flex-shrink: 0;
}

/* 评分 */
.rating-row { display: flex; gap: 8px; padding: 4px 0; }
.star {
  font-size: 36px;
  color: #e0e0e0;
  cursor: pointer;
  transition: color 0.1s, transform 0.1s;
  line-height: 1;
}
.star:active { transform: scale(1.2); }
.star.active { color: #facc15; }

/* 提交按钮 */
.submit-btn {
  width: 100%;
  padding: 14px;
  background: #4f46e5;
  color: #fff;
  border: none;
  border-radius: 12px;
  font-size: 17px;
  font-weight: 600;
  cursor: pointer;
  margin-top: 12px;
  letter-spacing: 0.5px;
  transition: background 0.15s, opacity 0.15s;
  -webkit-tap-highlight-color: transparent;
}
.submit-btn:active:not(:disabled) { background: #4338ca; opacity: 0.9; }
.submit-btn:disabled { opacity: 0.5; cursor: not-allowed; }

/* 加载 / 错误 */
.tip { text-align: center; padding: 80px 20px; font-size: 15px; color: #999; }
.tip.error { color: #ef4444; }

/* ── 提交成功页 ── */
.success-page {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 48px 16px 32px;
  gap: 16px;
}
.success-icon { font-size: 72px; line-height: 1; }
.success-msg { font-size: 18px; color: #222; font-weight: 500; text-align: center; }

.summary-card {
  width: 100%;
  max-width: 640px;
  background: #fff;
  border-radius: 12px;
  padding: 18px 16px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.06);
}
.summary-title {
  font-size: 15px;
  font-weight: 600;
  color: #4f46e5;
  margin-bottom: 12px;
}
.summary-table { width: 100%; border-collapse: collapse; font-size: 14px; }
.summary-table td { padding: 10px 8px; border-bottom: 1px solid #f0f0f0; vertical-align: top; }
.summary-table tr:last-child td { border-bottom: none; }
.field-name { color: #888; width: 36%; white-space: nowrap; }
.field-value { color: #222; font-weight: 500; word-break: break-word; }

/* ── 桌面端适配 ── */
@media (min-width: 640px) {
  .fill-header { padding: 36px 0 28px; }
  .fill-body { margin: 24px auto; padding: 28px 32px; }
  .fill-field input[type="text"],
  .fill-field input[type="number"],
  .fill-field input[type="date"],
  .fill-field input[type="time"],
  .fill-field textarea,
  .fill-field select { font-size: 14px; padding: 10px 12px; }
  .opt-row { font-size: 14px; }
  .submit-btn { font-size: 16px; padding: 12px; }
}
</style>
