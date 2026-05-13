const express = require('express')
const cors = require('cors')
const path = require('path')
const formRoutes = require('./routes/form')
const pushRoutes = require('./routes/push')

const app = express()
app.use(cors())
app.use(express.json())

// 提供前端构建产物
const distPath = path.join(__dirname, '../frontend/dist')
app.use(express.static(distPath))

app.use('/api/forms', formRoutes)
app.use('/api/push', pushRoutes)

// 所有非 API 路由返回 index.html（支持 Vue Router history 模式）
app.get('*', (req, res) => {
  if (!req.path.startsWith('/api')) {
    res.sendFile(path.join(distPath, 'index.html'))
  }
})

app.listen(4000, () => {
  console.log('Server running on http://localhost:4000')
})
