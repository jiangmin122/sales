<template>
  <div class="designer-layout">
    <header class="designer-header">
      <button class="btn-back" @click="goBack">← 返回</button>
      <input v-model="store.formTitle" class="form-title-input" placeholder="请输入表单标题" />
      <div class="header-actions">
        <button class="btn" @click="mappingVisible = true">数据映射</button>
        <button class="btn" @click="previewVisible = true">预览</button>
        <button class="btn" @click="saveForm">保存</button>
        <button class="btn btn-primary" @click="publishForm">发布</button>
      </div>
    </header>
    <div class="designer-body">
      <ComponentPanel />
      <Canvas />
      <PropertyPanel />
    </div>
    <PreviewModal v-if="previewVisible" @close="previewVisible = false" />
    <DataMappingModal v-if="mappingVisible" @close="mappingVisible = false" />
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useDesignerStore } from '../stores/designer'
import ComponentPanel from '../components/designer/ComponentPanel.vue'
import Canvas from '../components/designer/Canvas.vue'
import PropertyPanel from '../components/designer/PropertyPanel.vue'
import PreviewModal from '../components/designer/PreviewModal.vue'
import DataMappingModal from '../components/designer/DataMappingModal.vue'
import axios from 'axios'

const store = useDesignerStore()
const previewVisible = ref(false)
const mappingVisible = ref(false)

const route = useRoute()
const router = useRouter()
const editId = ref(null)  // 编辑模式时的表单 id

onMounted(async () => {
  const id = route.params.id
  if (id) {
    try {
      const res = await axios.get('/api/forms/' + id)
      const form = res.data
      editId.value = id
      store.formTitle = form.title
      store.formDesc = form.desc
      store.formConfig = form.config
      store.fields = form.fields
    } catch {
      alert('加载表单失败')
      router.push('/')
    }
  }
})

function goBack() {
  if (confirm('离开将丢失未保存的修改，确认离开？')) router.push('/')
}

async function saveForm() {
  try {
    const payload = {
      title: store.formTitle, desc: store.formDesc,
      config: store.formConfig, fields: store.fields, status: 'draft'
    }
    if (editId.value) {
      await axios.put('/api/forms/' + editId.value, payload)
    } else {
      const res = await axios.post('/api/forms', payload)
      editId.value = res.data.id
    }
    alert('保存成功')
  } catch (e) {
    alert('保存失败：' + (e.response?.data?.error || e.message))
  }
}

async function publishForm() {
  if (!store.fields.length) return alert('请先添加字段')
  try {
    const payload = {
      title: store.formTitle, desc: store.formDesc,
      config: store.formConfig, fields: store.fields, status: 'active'
    }
    if (editId.value) {
      await axios.put('/api/forms/' + editId.value, payload)
    } else {
      const res = await axios.post('/api/forms', payload)
      editId.value = res.data.id
    }
    alert('发布成功')
  } catch (e) {
    alert('发布失败：' + (e.response?.data?.error || e.message))
  }
}
</script>

<style>
* { box-sizing: border-box; margin: 0; padding: 0; }
body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #f5f6fa; }
.designer-layout { display: flex; flex-direction: column; height: 100vh; }
.designer-header {
  display: flex; align-items: center; gap: 12px;
  padding: 0 20px; height: 52px;
  background: #fff; border-bottom: 1px solid #e8e8e8;
  position: sticky; top: 0; z-index: 100;
}
.btn-back { background: none; border: none; cursor: pointer; font-size: 14px; color: #666; }
.form-title-input {
  flex: 1; border: none; outline: none; font-size: 16px; font-weight: 500;
  max-width: 300px; border-bottom: 1px solid transparent;
}
.form-title-input:focus { border-bottom-color: #4f46e5; }
.header-actions { display: flex; gap: 8px; margin-left: auto; }
.btn {
  padding: 6px 16px; border: 1px solid #d9d9d9; border-radius: 6px;
  background: #fff; cursor: pointer; font-size: 13px;
}
.btn:hover { border-color: #4f46e5; color: #4f46e5; }
.btn-primary { background: #4f46e5; color: #fff; border-color: #4f46e5; }
.btn-primary:hover { background: #4338ca; }
.designer-body { display: flex; flex: 1; overflow: hidden; }
</style>
