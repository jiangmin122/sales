import axios from 'axios'

// 公网访问时，后端地址从 sessionStorage 读取
// 本地开发时走 vite proxy（/api → localhost:4000）
const instance = axios.create({
  headers: {
    'ngrok-skip-browser-warning': 'true',
    'x-api-key': 'formflow-2026'
  }
})

instance.interceptors.request.use(config => {
  const backendBase = sessionStorage.getItem('backendBase')
  if (backendBase && !config.url.startsWith('http')) {
    config.url = backendBase + config.url
  }
  return config
})

export default instance
