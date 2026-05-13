<template>
  <div class="modal-overlay" @click.self="$emit('close')">
    <div class="modal">
      <div class="modal-header">
        <span>分享表单</span>
        <button @click="$emit('close')">✕</button>
      </div>
      <div class="modal-body">

        <!-- 公网地址设置 -->
        <div class="share-section">
          <div class="share-label">https://loverou.store</div>
          <div class="link-row">
            <input v-model="publicBase" class="link-input" placeholder="前端公网地址，如: https://abc123.ngrok-free.app" @input="savePublicBase" />
          </div>
          <div class="link-row" style="margin-top:6px">
            <input v-model="backendBase" class="link-input" placeholder="后端公网地址，如: https://xyz789.ngrok-free.app" @input="saveBackendBase" />
          </div>
          <div class="share-tip">
            运行 <code>ngrok http 3000</code> 和 <code>ngrok http 4000</code> 各得到一个公网地址，分别填入上方两栏
          </div>
        </div>

        <!-- 填写链接 -->
        <div class="share-section">
          <div class="share-label">填写链接</div>
          <div class="link-row">
            <input readonly :value="fillUrl" class="link-input" />
            <button class="btn-copy" @click="copyLink">{{ copied ? '已复制 ✓' : '复制' }}</button>
          </div>
        </div>

        <!-- 二维码 -->
        <div class="share-section">
          <div class="share-label">二维码</div>
          <div class="qr-area">
            <canvas ref="qrCanvas" class="qr-canvas"></canvas>
            <div class="qr-tip">扫码填写表单</div>
            <div class="qr-actions">
              <button class="btn-dl" @click="downloadQR('png')">下载 PNG</button>
              <button class="btn-dl" @click="downloadQR('svg')">下载 SVG</button>
            </div>
          </div>
        </div>

        <!-- 嵌入代码 -->
        <div class="share-section">
          <div class="share-label">嵌入代码</div>
          <textarea readonly class="embed-code" rows="3">{{ embedCode }}</textarea>
        </div>

      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import QRCode from 'qrcode'

const props = defineProps({ formId: String, formTitle: String })
defineEmits(['close'])

const qrCanvas = ref(null)
const copied = ref(false)

// 固定域名，通过 Cloudflare 命名 tunnel 绑定
const TUNNEL_URL = 'https://loverou.store'
const publicBase = ref(TUNNEL_URL)
const backendBase = ref('')

// 同步写入 sessionStorage
sessionStorage.setItem('publicBase', TUNNEL_URL)

function savePublicBase() {
  if (publicBase.value) sessionStorage.setItem('publicBase', publicBase.value.replace(/\/$/, ''))
  else sessionStorage.removeItem('publicBase')
  renderQR()
}

function saveBackendBase() {
  if (backendBase.value) sessionStorage.setItem('backendBase', backendBase.value.replace(/\/$/, ''))
  else sessionStorage.removeItem('backendBase')
}

async function renderQR() {
  if (qrCanvas.value && props.formId) {
    await QRCode.toCanvas(qrCanvas.value, fillUrl.value, {
      width: 200, margin: 2,
      color: { dark: '#1a1a2e', light: '#ffffff' }
    })
  }
}

const fillUrl = computed(() => {
  const publicBase = sessionStorage.getItem('publicBase')
  const base = publicBase || `http://${location.hostname}:${location.port}`
  return `${base}/fill/${props.formId}?skip=1`
})

const embedCode = computed(() =>
  `<iframe src="${fillUrl.value}" width="100%" height="600" frameborder="0"></iframe>`
)

onMounted(async () => {
  await renderQR()
})

async function copyLink() {
  await navigator.clipboard.writeText(fillUrl.value)
  copied.value = true
  setTimeout(() => copied.value = false, 2000)
}

function downloadQR(type) {
  if (type === 'png') {
    const link = document.createElement('a')
    link.download = `${props.formTitle || 'form'}-qrcode.png`
    link.href = qrCanvas.value.toDataURL('image/png')
    link.click()
  } else {
    // SVG 下载
    QRCode.toString(fillUrl.value, { type: 'svg' }, (err, svg) => {
      if (err) return
      const blob = new Blob([svg], { type: 'image/svg+xml' })
      const link = document.createElement('a')
      link.download = `${props.formTitle || 'form'}-qrcode.svg`
      link.href = URL.createObjectURL(blob)
      link.click()
      URL.revokeObjectURL(link.href)
    })
  }
}
</script>

<style scoped>
.modal-overlay {
  position: fixed; inset: 0; background: rgba(0,0,0,0.4);
  display: flex; align-items: center; justify-content: center; z-index: 1000;
}
.modal {
  background: #fff; border-radius: 10px; width: 520px;
  display: flex; flex-direction: column; overflow: hidden;
}
.modal-header {
  display: flex; justify-content: space-between; align-items: center;
  padding: 14px 20px; border-bottom: 1px solid #e8e8e8; font-weight: 600;
}
.modal-header button { background: none; border: none; cursor: pointer; font-size: 16px; color: #999; }
.modal-body { padding: 20px; display: flex; flex-direction: column; gap: 20px; }

.share-section {}
.share-label { font-size: 13px; font-weight: 600; color: #555; margin-bottom: 8px; }

.link-row { display: flex; gap: 8px; }
.link-input {
  flex: 1; padding: 8px 10px; border: 1px solid #d9d9d9;
  border-radius: 6px; font-size: 13px; color: #666; background: #f9f9f9;
}
.btn-copy {
  padding: 8px 16px; background: #4f46e5; color: #fff;
  border: none; border-radius: 6px; cursor: pointer; font-size: 13px; white-space: nowrap;
}
.btn-copy:hover { background: #4338ca; }

.qr-area { display: flex; flex-direction: column; align-items: center; gap: 10px; }
.qr-canvas { border: 1px solid #e8e8e8; border-radius: 8px; }
.qr-tip { font-size: 12px; color: #999; }
.qr-actions { display: flex; gap: 8px; }
.btn-dl {
  padding: 6px 16px; border: 1px solid #d9d9d9; border-radius: 6px;
  background: #fff; cursor: pointer; font-size: 13px;
}
.btn-dl:hover { border-color: #4f46e5; color: #4f46e5; }

.embed-code {
  width: 100%; padding: 8px 10px; border: 1px solid #d9d9d9;
  border-radius: 6px; font-size: 12px; color: #666;
  background: #f9f9f9; resize: none; font-family: monospace;
}
.share-tip { font-size: 11px; color: #999; margin-top: 6px; line-height: 1.5; }
.share-tip code { background: #f0f0f0; padding: 1px 5px; border-radius: 3px; font-size: 11px; }
</style>
