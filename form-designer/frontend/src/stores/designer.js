import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

export const useDesignerStore = defineStore('designer', () => {
  const formTitle = ref('未命名表单')
  const formDesc = ref('')
  const formConfig = ref({
    submitText: '提交',
    successMsg: '提交成功，感谢您的填写！',
    deadline: null,
    limitOnce: false,
    requireLogin: false,
    // 数据映射：{ 目标字段id: { "键字段1值-键字段2值": 填入值 } }
    dataMapping: []
  })

  const fields = ref([])
  const activeFieldId = ref(null)
  const activeField = computed(() => fields.value.find(f => f.id === activeFieldId.value) || null)

  function genId() {
    return 'field_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7)
  }

  function addField(type, index = -1) {
    const field = createDefaultField(type)
    if (index >= 0) {
      fields.value.splice(index, 0, field)
    } else {
      fields.value.push(field)
    }
    activeFieldId.value = field.id
    return field
  }

  function removeField(id) {
    const idx = fields.value.findIndex(f => f.id === id)
    if (idx !== -1) {
      fields.value = fields.value.filter(f => f.id !== id)
    }
    if (activeFieldId.value === id) activeFieldId.value = null
  }

  function duplicateField(id) {
    const field = fields.value.find(f => f.id === id)
    if (!field) return
    const copy = JSON.parse(JSON.stringify(field))
    copy.id = genId()
    copy.label = copy.label + '_副本'
    const idx = fields.value.findIndex(f => f.id === id)
    fields.value.splice(idx + 1, 0, copy)
    activeFieldId.value = copy.id
  }

  function updateField(id, patch) {
    const idx = fields.value.findIndex(f => f.id === id)
    if (idx !== -1) {
      fields.value[idx] = JSON.parse(JSON.stringify({ ...fields.value[idx], ...patch }))
    }
  }

  function selectField(id) {
    activeFieldId.value = id
  }

  function createDefaultField(type) {
    const base = {
      id: genId(),
      type,
      label: FIELD_LABELS[type] || '新字段',
      placeholder: '',
      required: false,
      visible: true,
      linkageRules: [],
      formula: ''
    }
    const extras = {
      radio: { options: ['选项1', '选项2', '选项3'] },
      checkbox: { options: ['选项1', '选项2', '选项3'] },
      select: { options: ['选项1', '选项2', '选项3'] },
      text: { maxLength: 200 },
      textarea: { maxLength: 1000 },
      number: { min: null, max: null, defaultValue: null, readonly: false },
      rating: { max: 5 },
      date: { format: 'YYYY-MM-DD' },
      time: { format: 'HH:mm' },
      matrix: { rows: ['行1', '行2'], cols: ['列1', '列2', '列3'] }
    }
    return { ...base, ...(extras[type] || {}) }
  }

  function moveField(fromIndex, toIndex) {
    if (fromIndex === toIndex) return
    const list = [...fields.value]
    const [item] = list.splice(fromIndex, 1)
    list.splice(toIndex, 0, item)
    fields.value = list
  }

  return {
    formTitle, formDesc, formConfig,
    fields, activeFieldId, activeField,
    addField, removeField, duplicateField,
    updateField, selectField, moveField
  }
})

export const FIELD_LABELS = {
  text: '单行文本', textarea: '多行文本', number: '数字',
  radio: '单选', checkbox: '多选', select: '下拉选择',
  date: '日期', time: '时间', rating: '评分',
  matrix: '矩阵题', upload: '图片上传', signature: '签名',
  address: '地址', phone: '手机号', email: '邮箱', formula: '公式计算'
}

export const FIELD_GROUPS = [
  {
    name: '基础组件',
    types: ['text', 'textarea', 'number', 'radio', 'checkbox', 'select', 'date', 'time', 'phone', 'email']
  },
  {
    name: '高级组件',
    types: ['rating', 'matrix', 'upload', 'signature', 'address']
  },
  {
    name: '逻辑与计算',
    types: ['formula']
  }
]
