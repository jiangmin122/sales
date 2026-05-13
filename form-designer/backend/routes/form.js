const express = require('express')
const { v4: uuidv4 } = require('uuid')
const fs = require('fs')
const path = require('path')
const router = express.Router()

// 文件持久化存储
const DB_FILE = path.join(__dirname, '../data/forms.json')

function loadForms() {
  try {
    if (!fs.existsSync(path.dirname(DB_FILE))) {
      fs.mkdirSync(path.dirname(DB_FILE), { recursive: true })
    }
    if (!fs.existsSync(DB_FILE)) return new Map()
    const data = JSON.parse(fs.readFileSync(DB_FILE, 'utf-8'))
    return new Map(Object.entries(data))
  } catch {
    return new Map()
  }
}

function saveForms(forms) {
  const obj = Object.fromEntries(forms)
  fs.writeFileSync(DB_FILE, JSON.stringify(obj, null, 2), 'utf-8')
}

const forms = loadForms()

// 创建/保存表单
router.post('/', (req, res) => {
  const { title, desc, config, fields, status } = req.body

  if (!title) return res.status(400).json({ error: '表单标题不能为空' })
  if (!Array.isArray(fields)) return res.status(400).json({ error: 'fields 格式错误' })

  // 校验联动规则引用的 sourceFieldId 是否存在
  const fieldIds = new Set(fields.map(f => f.id))
  for (const field of fields) {
    for (const rule of (field.linkageRules || [])) {
      if (rule.sourceFieldId && !fieldIds.has(rule.sourceFieldId)) {
        return res.status(400).json({
          error: `字段 "${field.label}" 的联动规则引用了不存在的字段 ID: ${rule.sourceFieldId}`
        })
      }
    }
  }

  const id = uuidv4()
  const form = {
    id,
    title,
    desc: desc || '',
    config: config || {},
    fields,
    status: status || 'draft',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    submissions: 0
  }
  forms.set(id, form)
  saveForms(forms)
  res.status(201).json({ id, message: '保存成功' })
})

// 获取表单列表
router.get('/', (req, res) => {
  const { status, keyword } = req.query
  let list = Array.from(forms.values())
  if (status && status !== 'all') list = list.filter(f => f.status === status)
  if (keyword) list = list.filter(f => f.title.includes(keyword))
  res.json(list.map(f => ({
    id: f.id, title: f.title, status: f.status,
    submissions: f.submissions, createdAt: f.createdAt
  })))
})

// 获取单个表单
router.get('/:id', (req, res) => {
  const form = forms.get(req.params.id)
  if (!form) return res.status(404).json({ error: '表单不存在' })
  res.json(form)
})

// 更新表单
router.put('/:id', (req, res) => {
  const form = forms.get(req.params.id)
  if (!form) return res.status(404).json({ error: '表单不存在' })
  const { title, desc, config, fields, status } = req.body
  Object.assign(form, {
    title: title ?? form.title,
    desc: desc ?? form.desc,
    config: config ?? form.config,
    fields: fields ?? form.fields,
    status: status ?? form.status,
    updatedAt: new Date().toISOString()
  })
  saveForms(forms)
  res.json({ message: '更新成功' })
})

// 删除表单
router.delete('/:id', (req, res) => {
  if (!forms.has(req.params.id)) return res.status(404).json({ error: '表单不存在' })
  forms.delete(req.params.id)
  saveForms(forms)
  res.json({ message: '删除成功' })
})

// 提交表单数据
router.post('/:id/submit', (req, res) => {
  const form = forms.get(req.params.id)
  if (!form) return res.status(404).json({ error: '表单不存在' })
  if (form.status !== 'active') return res.status(403).json({ error: '表单未开放填写' })

  const missing = form.fields
    .filter(f => f.required && f.visible)
    .filter(f => {
      const val = req.body[f.id]
      return val === undefined || val === null || val === '' ||
        (Array.isArray(val) && val.length === 0)
    })
    .map(f => f.label)

  if (missing.length) {
    return res.status(400).json({ error: `以下必填字段未填写：${missing.join('、')}` })
  }

  if (!form.submissionList) form.submissionList = []
  form.submissionList.push({
    id: uuidv4(),
    data: req.body,
    submittedAt: new Date().toISOString()
  })
  form.submissions++
  saveForms(forms)
  res.json({ message: form.config.successMsg || '提交成功' })
})

// 手动新增提交记录
router.post('/:id/submissions', (req, res) => {
  const form = forms.get(req.params.id)
  if (!form) return res.status(404).json({ error: '表单不存在' })
  if (!form.submissionList) form.submissionList = []
  form.submissionList.push({
    id: uuidv4(),
    data: req.body,
    submittedAt: new Date().toISOString()
  })
  form.submissions++
  saveForms(forms)
  res.status(201).json({ message: '新增成功' })
})

// 获取提交记录列表
router.get('/:id/submissions', (req, res) => {
  const form = forms.get(req.params.id)
  if (!form) return res.status(404).json({ error: '表单不存在' })
  res.json({
    fields: form.fields,
    submissions: form.submissionList || []
  })
})

// 删除提交记录
router.delete('/:id/submissions', (req, res) => {
  const form = forms.get(req.params.id)
  if (!form) return res.status(404).json({ error: '表单不存在' })
  const { ids } = req.body
  if (!Array.isArray(ids) || !ids.length) return res.status(400).json({ error: '请传入要删除的记录 id 列表' })
  const before = (form.submissionList || []).length
  form.submissionList = (form.submissionList || []).filter(s => !ids.includes(s.id))
  form.submissions = form.submissionList.length
  saveForms(forms)
  res.json({ message: `已删除 ${before - form.submissionList.length} 条记录` })
})
router.get('/:id/summary', (req, res) => {
  const form = forms.get(req.params.id)
  if (!form) return res.status(404).json({ error: '表单不存在' })

  const { nameFieldId, nameValue } = req.query
  let list = form.submissionList || []

  // 按姓名筛选
  if (nameFieldId && nameValue) {
    list = list.filter(s => String(s.data[nameFieldId]) === nameValue)
  }

  // 找出数字字段做汇总
  const numberFields = form.fields.filter(f => f.type === 'number')

  // 按日期排序
  list = [...list].sort((a, b) => new Date(a.submittedAt) - new Date(b.submittedAt))

  // 每条记录的关键字段值
  const rows = list.map(s => ({
    submittedAt: s.submittedAt,
    data: s.data
  }))

  res.json({ fields: numberFields, rows })
})

module.exports = router
