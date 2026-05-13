## 启动方式

### 后端
```bash
cd backend
npm install
npm run dev   # 运行在 http://localhost:4000
```

### 前端
```bash
cd frontend
npm install
npm run dev   # 运行在 http://localhost:3000
```

## 功能说明

- 左侧组件库：拖拽字段到画布
- 中间画布：点击字段选中，支持复制/删除
- 右侧属性面板：
  - 基础属性（标题、占位符、必填、显示）
  - 选项管理（单选/多选/下拉）
  - 公式计算：用 `{fieldId}` 引用其他数字字段，支持四则运算和 IF 表达式
  - 字段联动：配置"当某字段满足条件时，显示/隐藏/必填本字段"
- 顶部工具栏：预览、保存（草稿）、发布

## API 接口

| 方法   | 路径                  | 说明         |
|--------|-----------------------|--------------|
| POST   | /api/forms            | 创建/保存表单 |
| GET    | /api/forms            | 获取表单列表  |
| GET    | /api/forms/:id        | 获取表单详情  |
| PUT    | /api/forms/:id        | 更新表单      |
| DELETE | /api/forms/:id        | 删除表单      |
| POST   | /api/forms/:id/submit | 提交表单数据  |



项目结构：
form-designer/
├── frontend/
│   ├── src/
│   │   ├── stores/designer.js        # 状态管理（字段增删改、联动、公式）
│   │   ├── views/Designer.vue        # 设计器主页面（三栏布局）
│   │   └── components/designer/
│   │       ├── ComponentPanel.vue    # 左侧组件库（可拖拽）
│   │       ├── Canvas.vue            # 中间画布（拖放区域）
│   │       ├── FieldItem.vue         # 字段渲染 + 操作按钮
│   │       ├── PropertyPanel.vue     # 右侧属性配置（含联动/公式）
│   │       └── PreviewModal.vue      # 预览弹窗（联动+公式实时生效）
└── backend/
    ├── app.js                        # Express 入口
    └── routes/form.js                # 表单 CRUD + 提交接口

