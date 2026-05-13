<template>
  <div class="list-page">
    <header class="list-header">
      <span class="logo">FormFlow</span>
      <input v-model="keyword" class="search-input" placeholder="搜索表单..." @input="fetchForms" />
      <button class="btn-primary" @click="$router.push('/designer')">+ 新建表单</button>
    </header>

    <div class="list-body">
      <div class="tabs">
        <span
          v-for="tab in tabs" :key="tab.value"
          class="tab" :class="{ active: activeTab === tab.value }"
          @click="activeTab = tab.value; fetchForms()"
        >{{ tab.label }}</span>
      </div>

      <div v-if="loading" class="tip">加载中...</div>
      <div v-else-if="!forms.length" class="tip">暂无表单，点击右上角「+ 新建表单」开始创建</div>

      <div v-else class="card-grid">
        <div v-for="form in forms" :key="form.id" class="card">
          <div class="card-title">{{ form.title }}</div>
          <div class="card-meta">
            <span class="status-dot">{{ STATUS_LABEL[form.status] }}</span>
            <span class="submissions">{{ form.submissions }} 份</span>
          </div>
          <div class="card-time">{{ formatDate(form.createdAt) }}</div>
          <div class="card-actions">
            <button @click="$router.push('/designer/' + form.id)">编辑</button>
            <button @click="openShare(form)">分享</button>
            <button @click="$router.push('/submissions/' + form.id)">数据</button>
            <button @click="$router.push('/push/' + form.id)">推送</button>
            <button @click="deleteForm(form.id)" class="btn-danger">删除</button>
          </div>
        </div>
      </div>
    </div>

    <!-- 分享弹窗 -->
    <ShareModal
      v-if="shareTarget"
      :formId="shareTarget.id"
      :formTitle="shareTarget.title"
      @close="shareTarget = null"
    />
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import axios from 'axios'
import ShareModal from '../components/designer/ShareModal.vue'

const keyword = ref('')
const activeTab = ref('all')
const forms = ref([])
const loading = ref(false)
const shareTarget = ref(null)

const tabs = [
  { label: '全部', value: 'all' },
  { label: '收集中', value: 'active' },
  { label: '已关闭', value: 'closed' },
  { label: '草稿', value: 'draft' }
]

const STATUS_LABEL = {
  active: '🟢 收集中',
  closed: '🔴 已关闭',
  draft: '⚪ 草稿'
}

async function fetchForms() {
  loading.value = true
  try {
    const params = {}
    if (activeTab.value !== 'all') params.status = activeTab.value
    if (keyword.value) params.keyword = keyword.value
    const res = await axios.get('/api/forms', { params })
    forms.value = res.data
  } catch (e) {
    alert('加载失败：' + e.message)
  } finally {
    loading.value = false
  }
}

async function deleteForm(id) {
  if (!confirm('确认删除该表单？')) return
  await axios.delete('/api/forms/' + id)
  fetchForms()
}

function openShare(form) {
  shareTarget.value = form
}

function formatDate(iso) {
  return iso ? iso.slice(0, 10) : '-'
}

onMounted(fetchForms)
</script>

<style scoped>
.list-page { min-height: 100vh; background: #f5f6fa; }

.list-header {
  display: flex; align-items: center; gap: 12px;
  padding: 0 32px; height: 56px;
  background: #fff; border-bottom: 1px solid #e8e8e8;
  position: sticky; top: 0; z-index: 10;
}
.logo { font-size: 18px; font-weight: 700; color: #4f46e5; margin-right: 8px; }
.search-input {
  flex: 1; max-width: 280px; padding: 7px 12px;
  border: 1px solid #d9d9d9; border-radius: 6px; font-size: 13px;
}
.btn-primary {
  margin-left: auto; padding: 8px 18px;
  background: #4f46e5; color: #fff; border: none;
  border-radius: 6px; cursor: pointer; font-size: 14px;
}
.btn-primary:hover { background: #4338ca; }

.list-body { padding: 24px 32px; }

.tabs { display: flex; gap: 4px; margin-bottom: 20px; }
.tab {
  padding: 6px 16px; border-radius: 6px; cursor: pointer;
  font-size: 13px; color: #666; background: #fff; border: 1px solid #e8e8e8;
}
.tab.active { background: #4f46e5; color: #fff; border-color: #4f46e5; }

.tip { text-align: center; color: #bbb; padding: 60px 0; font-size: 14px; }

.card-grid {
  display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 16px;
}
.card {
  background: #fff; border-radius: 10px; padding: 18px 20px;
  border: 1px solid #e8e8e8; transition: box-shadow 0.15s;
}
.card:hover { box-shadow: 0 4px 16px rgba(0,0,0,0.08); }
.card-title { font-size: 15px; font-weight: 600; color: #222; margin-bottom: 10px; }
.card-meta { display: flex; align-items: center; justify-content: space-between; margin-bottom: 6px; }
.status-dot { font-size: 12px; color: #555; }
.submissions { font-size: 12px; color: #999; }
.card-time { font-size: 12px; color: #bbb; margin-bottom: 14px; }
.card-actions { display: flex; gap: 8px; }
.card-actions button {
  flex: 1; padding: 5px 0; border: 1px solid #e8e8e8;
  border-radius: 5px; background: #fff; cursor: pointer; font-size: 12px; color: #555;
}
.card-actions button:hover { border-color: #4f46e5; color: #4f46e5; }
.btn-danger:hover { border-color: #ef4444 !important; color: #ef4444 !important; }
</style>
