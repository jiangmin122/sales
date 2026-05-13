const express = require('express')
const cron = require('node-cron')
const axios = require('axios')
const { v4: uuidv4 } = require('uuid')
const fs = require('fs')
const path = require('path')
const router = express.Router()

// 持久化存储推送任务
const PUSH_FILE = path.join(__dirname, '../data/push_tasks.json')

function loadTasks() {
  try {
    if (!fs.existsSync(PUSH_FILE)) return new Map()
    const data = JSON.parse(fs.readFileSync(PUSH_FILE, 'utf-8'))
    return new Map(Object.entries(data))
  } catch { return new Map() }
}

function saveTasks(tasks) {
  const obj = Object.fromEntries(tasks)
  fs.writeFileSync(PUSH_FILE, JSON.stringify(obj, null, 2), 'utf-8')
}

const tasks = loadTasks()
// 运行中的 cron job 实例
const cronJobs = new Map()

// 启动时恢复所有激活的任务
tasks.forEach((task, id) => {
  if (task.enabled) scheduleJob(id, task)
})

// 发送企业微信机器人消息
async function sendWecomMessage(webhookUrl, content) {
  const res = await axios.post(webhookUrl, {
    msgtype: 'markdown',
    markdown: { content }
  })
  if (res.data.errcode !== 0) {
    throw new Error(`企业微信返回错误: ${res.data.errmsg}`)
  }
  return res.data
}

// 构建推送消息内容
function buildMessage(task, fillUrl) {
  const now = new Date().toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' })
  return [
    `## 📋 ${task.formTitle} - 填写提醒`,
    ``,
    `> **${task.message || '请及时填写以下表单'}**`,
    ``,
    `- 📅 推送时间：${now}`,
    `- ⏰ 截止时间：${task.deadline || '无限制'}`,
    ``,
    `[👉 点击填写表单](${fillUrl})`,
  ].join('\n')
}

// 注册 cron 定时任务
function scheduleJob(id, task) {
  // 先停掉旧的
  if (cronJobs.has(id)) {
    cronJobs.get(id).stop()
    cronJobs.delete(id)
  }
  if (!task.enabled || !task.cronExpr) return

  try {
    const job = cron.schedule(task.cronExpr, async () => {
      const fillUrl = `${task.baseUrl}/fill/${task.formId}`
      const content = buildMessage(task, fillUrl)
      try {
        await sendWecomMessage(task.webhookUrl, content)
        // 记录最后推送时间
        const t = tasks.get(id)
        if (t) {
          t.lastPushedAt = new Date().toISOString()
          t.lastStatus = 'success'
          saveTasks(tasks)
        }
        console.log(`[Push] 任务 ${id} 推送成功`)
      } catch (e) {
        const t = tasks.get(id)
        if (t) {
          t.lastPushedAt = new Date().toISOString()
          t.lastStatus = 'failed: ' + e.message
          saveTasks(tasks)
        }
        console.error(`[Push] 任务 ${id} 推送失败:`, e.message)
      }
    }, { timezone: 'Asia/Shanghai' })

    cronJobs.set(id, job)
    console.log(`[Push] 任务 ${id} 已调度: ${task.cronExpr}`)
  } catch (e) {
    console.error(`[Push] 任务 ${id} cron 表达式错误:`, e.message)
  }
}

// 获取所有推送任务
router.get('/', (req, res) => {
  const list = Array.from(tasks.values())
  res.json(list)
})

// 创建推送任务
router.post('/', (req, res) => {
  const { formId, formTitle, webhookUrl, cronExpr, message, deadline, baseUrl, enabled } = req.body
  if (!formId || !webhookUrl || !cronExpr) {
    return res.status(400).json({ error: '缺少必填参数：formId、webhookUrl、cronExpr' })
  }
  if (!cron.validate(cronExpr)) {
    return res.status(400).json({ error: 'cron 表达式格式错误' })
  }

  const id = uuidv4()
  const task = {
    id, formId, formTitle, webhookUrl, cronExpr,
    message: message || '',
    deadline: deadline || '',
    baseUrl: baseUrl || 'http://localhost:4000',
    enabled: enabled !== false,
    createdAt: new Date().toISOString(),
    lastPushedAt: null,
    lastStatus: null
  }
  tasks.set(id, task)
  saveTasks(tasks)
  if (task.enabled) scheduleJob(id, task)
  res.status(201).json({ id, message: '创建成功' })
})

// 更新推送任务
router.put('/:id', (req, res) => {
  const task = tasks.get(req.params.id)
  if (!task) return res.status(404).json({ error: '任务不存在' })

  const { webhookUrl, cronExpr, message, deadline, baseUrl, enabled } = req.body
  if (cronExpr && !cron.validate(cronExpr)) {
    return res.status(400).json({ error: 'cron 表达式格式错误' })
  }

  Object.assign(task, {
    webhookUrl: webhookUrl ?? task.webhookUrl,
    cronExpr: cronExpr ?? task.cronExpr,
    message: message ?? task.message,
    deadline: deadline ?? task.deadline,
    baseUrl: baseUrl ?? task.baseUrl,
    enabled: enabled ?? task.enabled
  })
  saveTasks(tasks)
  scheduleJob(req.params.id, task)
  res.json({ message: '更新成功' })
})

// 删除推送任务
router.delete('/:id', (req, res) => {
  if (!tasks.has(req.params.id)) return res.status(404).json({ error: '任务不存在' })
  if (cronJobs.has(req.params.id)) {
    cronJobs.get(req.params.id).stop()
    cronJobs.delete(req.params.id)
  }
  tasks.delete(req.params.id)
  saveTasks(tasks)
  res.json({ message: '删除成功' })
})

// 立即测试推送
router.post('/:id/test', async (req, res) => {
  const task = tasks.get(req.params.id)
  if (!task) return res.status(404).json({ error: '任务不存在' })

  const fillUrl = `${task.baseUrl}/fill/${task.formId}`
  const content = buildMessage(task, fillUrl)
  try {
    await sendWecomMessage(task.webhookUrl, content)
    res.json({ message: '测试推送成功，请查看企业微信群' })
  } catch (e) {
    res.status(500).json({ error: '推送失败: ' + e.message })
  }
})

module.exports = router
