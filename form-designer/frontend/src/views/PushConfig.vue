<template>
  <div class="push-page">
    <header class="push-header">
      <button class="btn-back" @click="$router.back()">← 返回</button>
      <span class="push-title">{{ formTitle }} · 定时推送</span>
      <button class="btn-primary" @click="openCreate">+ 新建推送任务</button>
    </header>

    <div class="push-body">
      <div v-if="loading" class="tip">加载中...</div>
      <div v-else-if="!tasks.length" class="tip">
        暂无推送任务，点击右上角新建
      </div>

      <div v-else class="task-list">
        <div v-for="task in tasks" :key="task.id" class="task-card">
          <div class="task-top">
            <div class="task-info">
              <span class="task-cron">⏰ {{ cronLabel(task.cronExpr) }}</span>
              <span class="task-status" :class="task.enabled ? 'on' : 'off'">
                {{ task.enabled ? '运行中' : '已停止' }}
              </span>
            </div>
            <div class="task-actions">
              <button @click="testPush(task)" :disabled="testing === task.id">
                {{ testing === task.id ? '推送中...' : '测试推送' }}
              </button>
              <button @click="toggleEnabled(task)">
                {{ task.enabled ? '停止' : '启动' }}
              </button>
              <button @click="openEdit(task)">编辑</button>
              <button @click="deleteTask(task.id)" class="btn-danger">删除</button>
            </div>
          </div>
          <div class="task-detail">
            <div class="detail-row">
              <span class="label">推送消息</span>
              <span>{{ task.message || '请及时填写以下表单' }}</span>
            </div>
            <div class="detail-row">
              <span class="label">截止时间</span>
              <span>{{ task.deadline || '无限制' }}</span>
            </div>
            <div class="detail-row">
              <span class="label">最近推送</span>
              <span :class="task.lastStatus === 'success' ? 'success' : 'fail'">
                {{ task.lastPushedAt ? formatTime(task.lastPushedAt) + ' · ' + (task.lastStatus === 'success' ? '成功' : task.lastStatus) : '尚未推送' }}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 新建/编辑弹窗 -->
    <div v-if="showModal" class="modal-overlay" @click.self="showModal = false">
      <div class="modal">
        <div class="modal-header">
          <span>{{ editingTask ? '编辑推送任务' : '新建推送任务' }}</span>
          <button @click="showModal = false">✕</button>
        </div>
        <div class="modal-body">

          <label class="form-item">
            <span>企业微信机器人 Webhook <a href="https://work.weixin.qq.com/help?person_id=1&doc_id=13376" target="_blank" class="help-link">如何获取？</a></span>
            <input v-model="form.webhookUrl" placeholder="https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=xxx" />
          </label>

          <label class="form-item">
            <span>推送频率</span>
            <select v-model="form.cronPreset" @change="onPresetChange">
              <option value="custom">自定义</option>
              <option value="0 9 * * *">每天 09:00</option>
              <option value="0 9 * * 1">每周一 09:00</option>
              <option value="0 9 1 * *">每月1号 09:00</option>
              <option value="0 9 * * 1-5">工作日 09:00</option>
              <option value="0 8,17 * * *">每天 08:00 和 17:00</option>
            </select>
          </label>

          <label class="form-item" v-if="form.cronPreset === 'custom'">
            <span>Cron 表达式 <span class="tip-text">分 时 日 月 周</span></span>
            <input v-model="form.cronExpr" placeholder="如: 0 9 * * * (每天9点)" />
          </label>

          <label class="form-item">
            <span>推送消息内容</span>
            <textarea v-model="form.message" rows="3" placeholder="请及时填写以下表单" />
          </label>

          <label class="form-item">
            <span>截止时间（可选，仅展示用）</span>
            <input v-model="form.deadline" placeholder="如: 今日 18:00 前" />
          </label>

          <label class="form-item">
            <span>表单访问地址前缀 <span class="tip-text">只填域名+端口，不含路径</span></span>
            <input v-model="form.baseUrl" placeholder="如: http://10.0.70.59:4000" />
          </label>

          <div class="modal-footer">
            <button class="btn-cancel" @click="showModal = false">取消</button>
            <button class="btn-submit" @click="saveTask" :disabled="saving">
              {{ saving ? '保存中...' : '保存' }}
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import axios from '../api.js'

const route = useRoute()
const formId = route.params.id
const formTitle = ref('')
const tasks = ref([])
const loading = ref(true)
const showModal = ref(false)
const saving = ref(false)
const testing = ref(null)
const editingTask = ref(null)

const form = ref(defaultForm())

function defaultForm() {
  return {
    webhookUrl: '',
    cronPreset: '0 9 * * *',
    cronExpr: '0 9 * * *',
    message: '',
    deadline: '',
    baseUrl: 'http://10.0.70.59:4000'
  }
}

onMounted(async () => {
  try {
    const [formRes, pushRes] = await Promise.all([
      axios.get('/api/forms/' + formId),
      axios.get('/api/push?formId=' + formId)
    ])
    formTitle.value = formRes.data.title
    tasks.value = pushRes.data.filter(t => t.formId === formId)
  } finally {
    loading.value = false
  }
})

function onPresetChange() {
  if (form.value.cronPreset !== 'custom') {
    form.value.cronExpr = form.value.cronPreset
  }
}

function openCreate() {
  editingTask.value = null
  form.value = defaultForm()
  showModal.value = true
}

function openEdit(task) {
  editingTask.value = task
  form.value = {
    webhookUrl: task.webhookUrl,
    cronPreset: task.cronExpr,
    cronExpr: task.cronExpr,
    message: task.message,
    deadline: task.deadline,
    baseUrl: task.baseUrl
  }
  showModal.value = true
}

async function saveTask() {
  if (!form.value.webhookUrl) return alert('请填写 Webhook 地址')
  const cronExpr = form.value.cronPreset === 'custom' ? form.value.cronExpr : form.value.cronPreset
  if (!cronExpr) return alert('请设置推送频率')

  saving.value = true
  try {
    const payload = {
      formId,
      formTitle: formTitle.value,
      webhookUrl: form.value.webhookUrl,
      cronExpr,
      message: form.value.message,
      deadline: form.value.deadline,
      baseUrl: form.value.baseUrl,
      enabled: true
    }
    if (editingTask.value) {
      await axios.put('/api/push/' + editingTask.value.id, payload)
    } else {
      await axios.post('/api/push', payload)
    }
    showModal.value = false
    await refreshTasks()
  } catch (e) {
    alert('保存失败：' + (e.response?.data?.error || e.message))
  } finally {
    saving.value = false
  }
}

async function toggleEnabled(task) {
  await axios.put('/api/push/' + task.id, { enabled: !task.enabled })
  await refreshTasks()
}

async function deleteTask(id) {
  if (!confirm('确认删除该推送任务？')) return
  await axios.delete('/api/push/' + id)
  await refreshTasks()
}

async function testPush(task) {
  testing.value = task.id
  try {
    const res = await axios.post('/api/push/' + task.id + '/test')
    alert(res.data.message)
  } catch (e) {
    alert('推送失败：' + (e.response?.data?.error || e.message))
  } finally {
    testing.value = null
  }
}

async function refreshTasks() {
  const res = await axios.get('/api/push')
  tasks.value = res.data.filter(t => t.formId === formId)
}

function cronLabel(expr) {
  const map = {
    '0 9 * * *': '每天 09:00',
    '0 9 * * 1': '每周一 09:00',
    '0 9 1 * *': '每月1号 09:00',
    '0 9 * * 1-5': '工作日 09:00',
    '0 8,17 * * *': '每天 08:00 和 17:00'
  }
  return map[expr] || expr
}

function formatTime(iso) {
  if (!iso) return '-'
  const d = new Date(iso)
  const pad = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}
</script>

<style scoped>
.push-page { min-height: 100vh; background: #f5f6fa; }
.push-header {
  display: flex; align-items: center; gap: 12px;
  padding: 0 24px; height: 52px;
  background: #fff; border-bottom: 1px solid #e8e8e8;
  position: sticky; top: 0; z-index: 10;
}
.btn-back { background: none; border: none; cursor: pointer; font-size: 14px; color: #666; }
.push-title { font-size: 15px; font-weight: 600; flex: 1; }
.btn-primary {
  padding: 6px 16px; background: #4f46e5; color: #fff;
  border: none; border-radius: 6px; cursor: pointer; font-size: 13px;
}
.btn-primary:hover { background: #4338ca; }

.push-body { padding: 20px 24px; }
.tip { text-align: center; color: #bbb; padding: 60px; font-size: 14px; }

.task-list { display: flex; flex-direction: column; gap: 12px; max-width: 760px; }
.task-card {
  background: #fff; border-radius: 10px; padding: 16px 20px;
  border: 1px solid #e8e8e8; box-shadow: 0 1px 4px rgba(0,0,0,0.04);
}
.task-top { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
.task-info { display: flex; align-items: center; gap: 10px; }
.task-cron { font-size: 15px; font-weight: 600; color: #333; }
.task-status { font-size: 12px; padding: 2px 8px; border-radius: 10px; }
.task-status.on { background: #dcfce7; color: #16a34a; }
.task-status.off { background: #f3f4f6; color: #999; }

.task-actions { display: flex; gap: 6px; }
.task-actions button {
  padding: 4px 12px; border: 1px solid #e8e8e8; border-radius: 5px;
  background: #fff; cursor: pointer; font-size: 12px; color: #555;
}
.task-actions button:hover { border-color: #4f46e5; color: #4f46e5; }
.task-actions button:disabled { opacity: 0.5; cursor: not-allowed; }
.btn-danger:hover { border-color: #ef4444 !important; color: #ef4444 !important; }

.task-detail { display: flex; flex-direction: column; gap: 6px; }
.detail-row { display: flex; gap: 12px; font-size: 13px; }
.label { color: #999; min-width: 60px; }
.success { color: #16a34a; }
.fail { color: #ef4444; }

/* 弹窗 */
.modal-overlay {
  position: fixed; inset: 0; background: rgba(0,0,0,0.4);
  display: flex; align-items: center; justify-content: center; z-index: 1000;
}
.modal { background: #fff; border-radius: 10px; width: 560px; overflow: hidden; }
.modal-header {
  display: flex; justify-content: space-between; align-items: center;
  padding: 14px 20px; border-bottom: 1px solid #e8e8e8; font-weight: 600;
}
.modal-header button { background: none; border: none; cursor: pointer; font-size: 16px; color: #999; }
.modal-body { padding: 20px; display: flex; flex-direction: column; gap: 14px; }

.form-item { display: flex; flex-direction: column; gap: 6px; font-size: 13px; color: #555; }
.form-item input, .form-item select, .form-item textarea {
  padding: 8px 10px; border: 1px solid #d9d9d9; border-radius: 6px; font-size: 13px;
}
.form-item textarea { resize: vertical; }
.tip-text { color: #999; font-size: 11px; margin-left: 6px; }
.help-link { color: #4f46e5; font-size: 11px; margin-left: 6px; }

.modal-footer { display: flex; justify-content: flex-end; gap: 8px; margin-top: 4px; }
.btn-cancel {
  padding: 7px 20px; border: 1px solid #d9d9d9; border-radius: 6px;
  background: #fff; cursor: pointer; font-size: 13px;
}
.btn-submit {
  padding: 7px 20px; background: #4f46e5; color: #fff;
  border: none; border-radius: 6px; cursor: pointer; font-size: 13px;
}
.btn-submit:hover:not(:disabled) { background: #4338ca; }
.btn-submit:disabled { opacity: 0.5; cursor: not-allowed; }
</style>
