<template>
  <div class="sub-page">
    <header class="sub-header">
      <button class="btn-back" @click="$router.back()">← 返回</button>
      <span class="sub-title">{{ formTitle }} · 数据管理</span>
      <div class="header-actions">
        <button
          v-if="selected.size > 0"
          class="btn-delete"
          @click="deleteSelected"
        >删除选中 ({{ selected.size }})</button>
        <button class="btn-export" @click="exportCSV" :disabled="!submissions.length">导出 CSV</button>
        <button class="btn-add" @click="openAddModal">+ 新增记录</button>
      </div>
    </header>

    <!-- 新增记录弹窗 -->
    <div v-if="showAddModal" class="modal-mask" @click.self="showAddModal = false">
      <div class="modal-box">
        <div class="modal-title">新增记录</div>
        <div class="modal-body">
          <div v-for="f in addVisibleFields" :key="f.id" class="form-row">
            <label class="form-label">
              <span v-if="f.required" class="req">*</span>{{ f.label }}
            </label>
            <template v-if="['text','phone','email'].includes(f.type)">
              <input v-model="addForm[f.id]" class="form-input" :placeholder="f.placeholder" @input="onAddInput" />
            </template>
            <template v-else-if="f.type === 'textarea'">
              <textarea v-model="addForm[f.id]" class="form-input" rows="3" :placeholder="f.placeholder" @input="onAddInput" />
            </template>
            <template v-else-if="f.type === 'number'">
              <input type="number" v-model.number="addForm[f.id]" class="form-input"
                :placeholder="f.placeholder" :readonly="f.readonly"
                :class="{ 'input-readonly': f.readonly }" @input="onAddInput" />
            </template>
            <template v-else-if="f.type === 'formula'">
              <input type="text" :value="addForm[f.id]" readonly class="form-input input-formula" placeholder="自动计算" />
            </template>
            <template v-else-if="f.type === 'select'">
              <select v-model="addForm[f.id]" class="form-input" @change="onAddInput">
                <option value="">{{ f.placeholder || '请选择' }}</option>
                <option v-for="opt in f.options" :key="opt" :value="opt">{{ opt }}</option>
              </select>
            </template>
            <template v-else-if="f.type === 'radio'">
              <div class="opt-group">
                <label v-for="opt in f.options" :key="opt" class="opt-item">
                  <input type="radio" :name="'add_'+f.id" :value="opt" v-model="addForm[f.id]" @change="onAddInput" /> {{ opt }}
                </label>
              </div>
            </template>
            <template v-else-if="f.type === 'checkbox'">
              <div class="opt-group">
                <label v-for="opt in f.options" :key="opt" class="opt-item">
                  <input type="checkbox" :value="opt" v-model="addForm[f.id]" @change="onAddInput" /> {{ opt }}
                </label>
              </div>
            </template>
            <template v-else-if="f.type === 'date'">
              <input type="date" v-model="addForm[f.id]" class="form-input" @change="onAddInput" />
            </template>
            <template v-else-if="f.type === 'time'">
              <input type="time" v-model="addForm[f.id]" class="form-input" @change="onAddInput" />
            </template>
            <template v-else-if="f.type === 'rating'">
              <div class="rating-row">
                <span v-for="i in (f.max || 5)" :key="i"
                  class="star" :class="{ active: addForm[f.id] >= i }"
                  @click="addForm[f.id] = i; onAddInput()">★</span>
              </div>
            </template>
            <template v-else-if="f.type === 'address'">
              <input type="text" v-model="addForm[f.id]" class="form-input" placeholder="省 / 市 / 区" />
            </template>
            <template v-else>
              <input v-model="addForm[f.id]" class="form-input" />
            </template>
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn-cancel" @click="showAddModal = false">取消</button>
          <button class="btn-confirm" @click="submitAdd">确认新增</button>
        </div>
      </div>
    </div>

    <div class="sub-body">
      <div v-if="loading" class="tip">加载中...</div>
      <div v-else-if="!submissions.length" class="tip">暂无提交数据</div>

      <div v-else class="table-wrap">
        <!-- 筛选栏 -->
        <div class="filter-bar">
          <input
            v-model="filterKeyword"
            class="filter-input"
            placeholder="关键词搜索（任意字段）"
            @input="currentPage = 1"
          />
          <span class="filter-label">提交时间</span>
          <input type="date" v-model="filterDateFrom" class="filter-date" @change="currentPage = 1" />
          <span class="filter-sep">—</span>
          <input type="date" v-model="filterDateTo" class="filter-date" @change="currentPage = 1" />
          <button v-if="hasFilter" class="btn-clear-filter" @click="clearFilter">✕ 清除筛选</button>
        </div>

        <div class="table-meta">
          共 {{ filteredSubmissions.length }} 条
          <span v-if="filteredSubmissions.length !== submissions.length" class="filter-tip">（全部 {{ submissions.length }} 条）</span>
          <span v-if="selected.size > 0" class="selected-tip">已选 {{ selected.size }} 条</span>
          <span class="page-size-wrap">
            每页
            <select v-model="pageSize" class="page-size-select" @change="currentPage = 1">
              <option :value="10">10</option>
              <option :value="20">20</option>
              <option :value="50">50</option>
              <option :value="100">100</option>
            </select>
            条
          </span>
        </div>
        <table class="data-table">
          <thead>
            <tr>
              <th class="col-check">
                <input type="checkbox" :checked="allChecked" @change="toggleAll" />
              </th>
              <th>#</th>
              <th>提交时间</th>
              <th v-for="col in mergedColumns" :key="col.type === 'field' ? col.field.id : col.sourceId + '_linked'">
                {{ col.type === 'field' ? col.field.label : col.label }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="(sub, i) in pagedSubmissions" :key="sub.id"
              :class="{ 'row-selected': selected.has(sub.id) }"
              @click="toggleRow(sub.id)"
            >
              <td class="col-check" @click.stop>
                <input type="checkbox" :checked="selected.has(sub.id)" @change="toggleRow(sub.id)" />
              </td>
              <td>{{ (currentPage - 1) * pageSize + i + 1 }}</td>
              <td>{{ formatTime(sub.submittedAt) }}</td>
              <td v-for="col in mergedColumns" :key="col.type === 'field' ? col.field.id : col.sourceId + '_linked'">
                {{ getCellVal(sub, col) }}
              </td>
            </tr>
          </tbody>
        </table>

        <!-- 分页控件 -->
        <div class="pagination" v-if="totalPages > 1">
          <button class="page-btn" :disabled="currentPage === 1" @click="currentPage = 1">«</button>
          <button class="page-btn" :disabled="currentPage === 1" @click="currentPage--">‹</button>
          <button
            v-for="p in pageNumbers" :key="p"
            class="page-btn" :class="{ active: p === currentPage, ellipsis: p === '...' }"
            :disabled="p === '...'"
            @click="p !== '...' && (currentPage = p)"
          >{{ p }}</button>
          <button class="page-btn" :disabled="currentPage === totalPages" @click="currentPage++">›</button>
          <button class="page-btn" :disabled="currentPage === totalPages" @click="currentPage = totalPages">»</button>
          <span class="page-info">{{ currentPage }} / {{ totalPages }} 页</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import axios from '../api.js'

const route = useRoute()
const loading = ref(true)
const fields = ref([])
const submissions = ref([])
const formTitle = ref('')
const selected = ref(new Set())
const showAddModal = ref(false)
const addForm = ref({})
const addVisibility = ref({})
const addMappedFields = ref(new Set())
// 当前表单完整配置（含 config.dataMapping）
const formConfig = ref(null)

const addVisibleFields = computed(() =>
  fields.value.filter(f => addVisibility.value[f.id] !== false)
)

function openAddModal() {
  const today = new Date().toISOString().slice(0, 10)
  addForm.value = {}
  addVisibility.value = {}
  addMappedFields.value = new Set()
  fields.value.forEach(f => {
    addVisibility.value[f.id] = f.visible !== false
    if (f.type === 'checkbox') addForm.value[f.id] = []
    else if (f.type === 'date') addForm.value[f.id] = today
    else if (f.type === 'number' && f.defaultValue != null) addForm.value[f.id] = f.defaultValue
    else addForm.value[f.id] = ''
  })
  evalAddFormulas()
  showAddModal.value = true
}

function onAddInput() {
  applyAddLinkage()
  evalAddFormulas()
}

function applyAddLinkage() {
  fields.value.forEach(field => {
    for (const rule of (field.linkageRules || [])) {
      if (!rule.sourceFieldId) continue
      const val = addForm.value[rule.sourceFieldId]
      const matched = checkCondition(val, rule.operator, rule.value)
      if (matched) {
        if (rule.action === 'show') addVisibility.value[field.id] = true
        else if (rule.action === 'hide') addVisibility.value[field.id] = false
        else if (rule.action === 'required') field.required = true
        else if (rule.action === 'optional') field.required = false
      } else {
        if (rule.action === 'show') {
          addVisibility.value[field.id] = false
          if (['select', 'radio', 'checkbox'].includes(field.type)) {
            addForm.value[field.id] = field.type === 'checkbox' ? [] : ''
          }
        } else if (rule.action === 'hide') {
          addVisibility.value[field.id] = true
        }
      }
    }
  })
  applyAddDataMapping()
}

function applyAddDataMapping() {
  const mappingRules = formConfig.value?.config?.dataMapping || []
  mappingRules.forEach(rule => {
    if (!rule.targetFieldId || !rule.keyFields?.length) return
    const keyParts = rule.keyFields
      .map(fid => String(addForm.value[fid] ?? '').trim())
      .filter(v => v !== '')
    if (!keyParts.length) {
      addForm.value[rule.targetFieldId] = ''
      addMappedFields.value.delete(rule.targetFieldId)
      return
    }
    const key = keyParts.join('-')
    const match = rule.mappings.find(m => m.key === key)
    if (match !== undefined && match.value != null) {
      addForm.value[rule.targetFieldId] = match.value
      addMappedFields.value.add(rule.targetFieldId)
    } else {
      addForm.value[rule.targetFieldId] = ''
      addMappedFields.value.delete(rule.targetFieldId)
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

function evalAddFormulas() {
  fields.value.filter(f => f.formula && !addMappedFields.value.has(f.id)).forEach(f => {
    try {
      let expr = f.formula.replace(/\{([\w]+)\}/g, (_, id) => {
        const refField = fields.value.find(ff => ff.id === id)
        const val = addForm.value[id]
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
      addForm.value[f.id] = typeof result === 'number' ? parseFloat(result.toFixed(2)) : (result ?? '')
    } catch { addForm.value[f.id] = '计算错误' }
  })
}

async function submitAdd() {
  const missing = fields.value
    .filter(f => addVisibility.value[f.id] !== false && f.required)
    .filter(f => {
      const v = addForm.value[f.id]
      return v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0)
    }).map(f => f.label)
  if (missing.length) return alert(`以下必填字段未填写：${missing.join('、')}`)
  try {
    await axios.post(`/api/forms/${route.params.id}/submissions`, addForm.value)
    showAddModal.value = false
    await refreshData()
  } catch (e) {
    alert('新增失败：' + (e.response?.data?.error || e.message))
  }
}

// 筛选
const filterKeyword = ref('')
const filterDateFrom = ref('')
const filterDateTo = ref('')

const hasFilter = computed(() => filterKeyword.value || filterDateFrom.value || filterDateTo.value)

function clearFilter() {
  filterKeyword.value = ''
  filterDateFrom.value = ''
  filterDateTo.value = ''
  currentPage.value = 1
}

const filteredSubmissions = computed(() => {
  let list = submissions.value
  if (filterDateFrom.value) {
    list = list.filter(s => s.submittedAt >= filterDateFrom.value)
  }
  if (filterDateTo.value) {
    // 包含当天：to 日期 +1 天
    const toEnd = filterDateTo.value + 'T23:59:59'
    list = list.filter(s => s.submittedAt <= toEnd)
  }
  if (filterKeyword.value.trim()) {
    const kw = filterKeyword.value.trim().toLowerCase()
    list = list.filter(s => {
      // 搜索所有字段值
      return Object.values(s.data).some(v => {
        if (Array.isArray(v)) return v.some(i => String(i).toLowerCase().includes(kw))
        return String(v ?? '').toLowerCase().includes(kw)
      }) || formatTime(s.submittedAt).includes(kw)
    })
  }
  return list
})

// 分页
const currentPage = ref(1)
const pageSize = ref(20)

const totalPages = computed(() => Math.ceil(filteredSubmissions.value.length / pageSize.value) || 1)

const pagedSubmissions = computed(() => {
  const start = (currentPage.value - 1) * pageSize.value
  return filteredSubmissions.value.slice(start, start + pageSize.value)
})

const pageNumbers = computed(() => {
  const total = totalPages.value
  const cur = currentPage.value
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)
  const pages = []
  pages.push(1)
  if (cur > 3) pages.push('...')
  for (let i = Math.max(2, cur - 1); i <= Math.min(total - 1, cur + 1); i++) pages.push(i)
  if (cur < total - 2) pages.push('...')
  pages.push(total)
  return pages
})

const allChecked = computed(() =>
  filteredSubmissions.value.length > 0 && filteredSubmissions.value.every(s => selected.value.has(s.id))
)

function toggleAll() {
  if (allChecked.value) {
    selected.value = new Set()
  } else {
    selected.value = new Set(filteredSubmissions.value.map(s => s.id))
  }
}

function toggleRow(id) {
  const s = new Set(selected.value)
  s.has(id) ? s.delete(id) : s.add(id)
  selected.value = s
}

async function deleteSelected() {
  if (!selected.value.size) return
  if (!confirm(`确认删除选中的 ${selected.value.size} 条记录？`)) return
  try {
    await axios.delete(`/api/forms/${route.params.id}/submissions`, {
      data: { ids: Array.from(selected.value) }
    })
    selected.value = new Set()
    await refreshData()
  } catch (e) {
    alert('删除失败：' + (e.response?.data?.error || e.message))
  }
}

async function refreshData() {
  const subRes = await axios.get(`/api/forms/${route.params.id}/submissions`)
  fields.value = subRes.data.fields
  submissions.value = subRes.data.submissions
  if (currentPage.value > totalPages.value) currentPage.value = totalPages.value || 1
}

// 构建合并后的列定义
// 有联动 show 规则的字段，按 sourceFieldId 分组合并为一列
const mergedColumns = computed(() => {
  const allFields = fields.value
  // 收集所有被"show"联动控制的字段 id
  const linkedFieldIds = new Set()
  // sourceFieldId -> 被它控制的字段列表
  const linkGroups = {}

  allFields.forEach(f => {
    (f.linkageRules || []).forEach(rule => {
      if (rule.action === 'show' && rule.sourceFieldId) {
        linkedFieldIds.add(f.id)
        if (!linkGroups[rule.sourceFieldId]) linkGroups[rule.sourceFieldId] = []
        if (!linkGroups[rule.sourceFieldId].includes(f.id)) {
          linkGroups[rule.sourceFieldId].push(f.id)
        }
      }
    })
  })

  const cols = []
  const addedLinkedSources = new Set()

  allFields.forEach(f => {
    if (linkedFieldIds.has(f.id)) return // 被联动的字段本身不单独成列

    cols.push({ type: 'field', field: f })

    // 如果这个字段有联动子字段，紧跟着加一个合并列
    if (linkGroups[f.id] && !addedLinkedSources.has(f.id)) {
      addedLinkedSources.add(f.id)
      cols.push({
        type: 'linked',
        label: f.label + '(关联)',
        sourceId: f.id,
        childIds: linkGroups[f.id]
      })
    }
  })

  return cols
})

onMounted(async () => {
  try {
    const [formRes, subRes] = await Promise.all([
      axios.get('/api/forms/' + route.params.id),
      axios.get(`/api/forms/${route.params.id}/submissions`)
    ])
    formTitle.value = formRes.data.title
    formConfig.value = formRes.data
    fields.value = subRes.data.fields
    submissions.value = subRes.data.submissions
  } finally {
    loading.value = false
  }
})

// 转本地时间
function formatTime(iso) {
  if (!iso) return '-'
  const d = new Date(iso)
  const pad = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

function formatVal(val) {
  if (val === undefined || val === null || val === '') return '-'
  if (Array.isArray(val)) return val.join('、')
  return String(val)
}

// 取合并列的值：找 childIds 中第一个有值的
function getLinkedVal(sub, childIds) {
  for (const id of childIds) {
    const v = sub.data[id]
    if (v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && v.length === 0)) {
      return formatVal(v)
    }
  }
  return '-'
}

function getCellVal(sub, col) {
  if (col.type === 'field') return formatVal(sub.data[col.field.id])
  return getLinkedVal(sub, col.childIds)
}

function exportCSV() {
  const headers = ['#', '提交时间', ...mergedColumns.value.map(c =>
    c.type === 'field' ? c.field.label : c.label
  )]
  const rows = submissions.value.map((sub, i) => [
    i + 1,
    formatTime(sub.submittedAt),
    ...mergedColumns.value.map(c => {
      if (c.type === 'field') {
        const v = sub.data[c.field.id]
        return Array.isArray(v) ? v.join('|') : (v ?? '')
      }
      return getLinkedVal(sub, c.childIds)
    })
  ])

  const csvContent = [headers, ...rows]
    .map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    .join('\n')

  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8' })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = `${formTitle.value}-数据列表.csv`
  link.click()
  URL.revokeObjectURL(link.href)
}
</script>

<style scoped>
.sub-page { min-height: 100vh; background: #f5f6fa; }
.sub-header {
  display: flex; align-items: center; gap: 12px;
  padding: 0 24px; height: 52px;
  background: #fff; border-bottom: 1px solid #e8e8e8;
  position: sticky; top: 0; z-index: 10;
}
.btn-back { background: none; border: none; cursor: pointer; font-size: 14px; color: #666; }
.sub-title { font-size: 15px; font-weight: 600; flex: 1; }
.btn-export {
  padding: 6px 16px; background: #4f46e5; color: #fff;
  border: none; border-radius: 6px; cursor: pointer; font-size: 13px;
}
.btn-export:hover:not(:disabled) { background: #4338ca; }
.btn-export:disabled { opacity: 0.4; cursor: not-allowed; }
.btn-delete {
  padding: 6px 16px; background: #ef4444; color: #fff;
  border: none; border-radius: 6px; cursor: pointer; font-size: 13px;
}
.btn-delete:hover { background: #dc2626; }
.header-actions { display: flex; gap: 8px; }

.sub-body { padding: 20px 24px; }
.tip { text-align: center; color: #bbb; padding: 60px; font-size: 14px; }
.table-meta { font-size: 13px; color: #999; margin-bottom: 10px; display: flex; align-items: center; gap: 12px; }
.selected-tip { color: #4f46e5; font-weight: 500; }
.col-check { width: 40px; text-align: center; }
.row-selected td { background: #f0f0ff; }
.data-table tr:hover td { background: #fafafa; }
.row-selected:hover td { background: #e8e8ff; }

.table-wrap { overflow-x: auto; }
.data-table {
  width: 100%; border-collapse: collapse;
  background: #fff; border-radius: 8px; overflow: hidden;
  box-shadow: 0 1px 4px rgba(0,0,0,0.06);
}
.data-table th {
  background: #f8f8ff; padding: 10px 14px;
  font-size: 13px; font-weight: 600; color: #555;
  border-bottom: 1px solid #e8e8e8; white-space: nowrap; text-align: left;
}
.data-table td {
  padding: 10px 14px; font-size: 13px; color: #333;
  border-bottom: 1px solid #f0f0f0; max-width: 200px;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.btn-add {
  padding: 6px 16px; background: #10b981; color: #fff;
  border: none; border-radius: 6px; cursor: pointer; font-size: 13px;
}
.btn-add:hover { background: #059669; }
.modal-mask {
  position: fixed; inset: 0; background: rgba(0,0,0,0.4);
  display: flex; align-items: center; justify-content: center; z-index: 100;
}
.modal-box {
  background: #fff; border-radius: 10px; width: 480px; max-height: 80vh;
  display: flex; flex-direction: column; box-shadow: 0 8px 32px rgba(0,0,0,0.18);
}
.modal-title { padding: 18px 20px 12px; font-size: 16px; font-weight: 600; border-bottom: 1px solid #f0f0f0; }
.modal-body { padding: 16px 20px; overflow-y: auto; flex: 1; }
.form-row { margin-bottom: 14px; }
.form-label { display: block; font-size: 13px; color: #555; margin-bottom: 5px; }
.req { color: #ef4444; margin-left: 2px; }
.form-input {
  width: 100%; padding: 7px 10px; border: 1px solid #d1d5db;
  border-radius: 6px; font-size: 13px; box-sizing: border-box;
}
.form-input:focus { outline: none; border-color: #4f46e5; }
.radio-group { display: flex; flex-wrap: wrap; gap: 12px; font-size: 13px; }
.opt-group { display: flex; flex-wrap: wrap; gap: 12px; font-size: 13px; }
.opt-item { display: flex; align-items: center; gap: 4px; cursor: pointer; }
.rating-row { display: flex; gap: 4px; }
.star { font-size: 24px; color: #d9d9d9; cursor: pointer; transition: color 0.1s; }
.star.active { color: #facc15; }
.input-readonly { background: #f5f5f5; color: #666; cursor: not-allowed; }
.input-formula { background: #f5f5f5; color: #4f46e5; font-weight: 500; }
.modal-footer { padding: 12px 20px; border-top: 1px solid #f0f0f0; display: flex; justify-content: flex-end; gap: 8px; }
.btn-cancel { padding: 6px 16px; background: #f3f4f6; border: none; border-radius: 6px; cursor: pointer; font-size: 13px; }
.btn-confirm { padding: 6px 16px; background: #4f46e5; color: #fff; border: none; border-radius: 6px; cursor: pointer; font-size: 13px; }
.btn-confirm:hover { background: #4338ca; }
.data-table tr:last-child td { border-bottom: none; }

.filter-bar {
  display: flex; align-items: center; gap: 8px;
  padding: 12px 0 10px; flex-wrap: wrap;
}
.filter-input {
  padding: 6px 10px; border: 1px solid #e0e0e0; border-radius: 6px;
  font-size: 13px; width: 200px;
}
.filter-input:focus { outline: none; border-color: #4f46e5; }
.filter-label { font-size: 13px; color: #888; white-space: nowrap; }
.filter-date {
  padding: 6px 8px; border: 1px solid #e0e0e0; border-radius: 6px; font-size: 13px;
}
.filter-date:focus { outline: none; border-color: #4f46e5; }
.filter-sep { color: #bbb; font-size: 13px; }
.btn-clear-filter {
  padding: 5px 12px; background: #f3f4f6; border: 1px solid #e0e0e0;
  border-radius: 6px; cursor: pointer; font-size: 12px; color: #666;
}
.btn-clear-filter:hover { background: #fee2e2; border-color: #fca5a5; color: #ef4444; }
.filter-tip { color: #aaa; font-size: 12px; }

.pagination {
  display: flex; align-items: center; gap: 4px;
  padding: 14px 4px 4px; flex-wrap: wrap;
}
.page-btn {
  min-width: 32px; height: 32px; padding: 0 8px;
  border: 1px solid #e0e0e0; background: #fff;
  border-radius: 6px; cursor: pointer; font-size: 13px; color: #333;
  transition: all 0.15s;
}
.page-btn:hover:not(:disabled):not(.ellipsis) { border-color: #4f46e5; color: #4f46e5; }
.page-btn.active { background: #4f46e5; color: #fff; border-color: #4f46e5; }
.page-btn:disabled { opacity: 0.4; cursor: not-allowed; }
.page-btn.ellipsis { border: none; background: none; cursor: default; }
.page-info { font-size: 13px; color: #999; margin-left: 6px; }
.page-size-wrap { display: flex; align-items: center; gap: 4px; font-size: 13px; color: #999; margin-left: auto; }
.page-size-select {
  padding: 2px 6px; border: 1px solid #e0e0e0; border-radius: 4px;
  font-size: 13px; cursor: pointer;
}
</style>
