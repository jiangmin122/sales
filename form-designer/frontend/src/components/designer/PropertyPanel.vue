<template>
  <aside class="property-panel">
    <div class="panel-title">属性配置</div>
    <div v-if="!field" class="empty-tip">点击左侧字段进行配置</div>

    <template v-else>
      <section class="section">
        <div class="section-title">基础</div>
        <label class="prop-item">
          <span>题目标题</span>
          <input v-model="field.label" @input="sync" />
        </label>
        <label class="prop-item">
          <span>占位提示</span>
          <input v-model="field.placeholder" @input="sync" placeholder="请输入..." />
        </label>
        <label class="prop-item row">
          <span>是否必填</span>
          <input type="checkbox" v-model="field.required" @change="sync" />
        </label>
        <label class="prop-item row">
          <span>是否显示</span>
          <input type="checkbox" v-model="field.visible" @change="sync" />
        </label>
      </section>

      <!-- 选项配置 -->
      <section v-if="hasOptions" class="section">
        <div class="section-title">选项</div>
        <div v-for="(opt, i) in field.options" :key="i" class="option-row">
          <input v-model="field.options[i]" @input="sync" />
          <button @click="removeOption(i)">🗑</button>
        </div>
        <button class="btn-add" @click="addOption">+ 添加选项</button>
      </section>

      <!-- 数字默认值 -->
      <section v-if="field.type === 'number'" class="section">
        <div class="section-title">数字设置</div>
        <label class="prop-item">
          <span>默认值（固定值）</span>
          <input type="number" v-model.number="field.defaultValue" @input="sync" placeholder="留空则不预填" />
        </label>
        <label class="prop-item row">
          <span>只读（不可修改）</span>
          <input type="checkbox" v-model="field.readonly" @change="sync" />
        </label>
      </section>

      <!-- 文本限制 -->
      <section v-if="['text','textarea'].includes(field.type)" class="section">
        <div class="section-title">文本限制</div>
        <label class="prop-item">
          <span>最大字数</span>
          <input type="number" v-model.number="field.maxLength" @input="sync" />
        </label>
      </section>

      <!-- 公式计算 -->
      <section v-if="['number','formula'].includes(field.type)" class="section">
        <div class="section-title">公式计算</div>
        <div class="formula-tip">
          用 <code>{fieldId}</code> 引用字段值，支持：<br/>
          · 四则运算：+ - * /<br/>
          · 条件：IF(条件, 真值, 假值)<br/>
          · 日期差：DATEDIFF({日期1}, {日期2}) → 天数<br/>
          · 提取年/月/日：YEAR({日期}), MONTH({日期}), DAY({日期})<br/>
          · 今天：TODAY()<br/>
          · 格式化：DATEFORMAT({日期}, 'YYYY-MM-DD')
        </div>
        <label class="prop-item">
          <span>公式表达式</span>
          <input v-model="field.formula" @input="sync" placeholder="如: DATEDIFF({end}, {start})" />
        </label>
        <div v-if="refFields.length" class="field-refs">
          <div class="refs-title">点击插入字段引用</div>
          <span
            v-for="f in refFields" :key="f.id"
            class="ref-tag" @click="insertRef(f.id)"
          >{{ f.label }} <code>{{ '{' + f.id + '}' }}</code></span>
        </div>
        <div class="fn-list">
          <div class="refs-title">点击插入函数</div>
          <span v-for="fn in DATE_FNS" :key="fn.tpl" class="ref-tag fn-tag" @click="insertFn(fn.tpl)">
            {{ fn.label }}
          </span>
        </div>
      </section>

      <!-- 字段联动 -->
      <section class="section">
        <div class="section-title">
          字段联动
          <button class="btn-add-small" @click="addLinkageRule">+ 添加规则</button>
        </div>
        <div v-if="!field.linkageRules?.length" class="empty-tip small">暂无联动规则</div>
        <div v-for="(rule, i) in field.linkageRules" :key="i" class="linkage-rule">
          <div class="rule-header">
            规则 {{ i + 1 }}
            <button @click="removeLinkageRule(i)">✕</button>
          </div>
          <label class="prop-item">
            <span>当字段</span>
            <select v-model="rule.sourceFieldId" @change="sync">
              <option value="">请选择</option>
              <option v-for="f in otherFields" :key="f.id" :value="f.id">{{ f.label }}</option>
            </select>
          </label>
          <label class="prop-item">
            <span>条件</span>
            <select v-model="rule.operator" @change="sync">
              <option value="eq">等于</option>
              <option value="neq">不等于</option>
              <option value="contains">包含</option>
              <option value="gt">大于</option>
              <option value="lt">小于</option>
            </select>
          </label>
          <label class="prop-item">
            <span>值</span>
            <input v-model="rule.value" @input="sync" placeholder="触发值" />
          </label>
          <label class="prop-item">
            <span>则执行</span>
            <select v-model="rule.action" @change="sync">
              <option value="show">显示本字段</option>
              <option value="hide">隐藏本字段</option>
              <option value="required">设为必填</option>
              <option value="optional">取消必填</option>
            </select>
          </label>
        </div>
      </section>

      <!-- 评分设置 -->
      <section v-if="field.type === 'rating'" class="section">
        <div class="section-title">评分设置</div>
        <label class="prop-item">
          <span>最大星级</span>
          <input type="number" v-model.number="field.max" min="3" max="10" @input="sync" />
        </label>
      </section>

      <!-- 矩阵题 -->
      <section v-if="field.type === 'matrix'" class="section">
        <div class="section-title">行设置</div>
        <div v-for="(row, i) in field.rows" :key="'r'+i" class="option-row">
          <input v-model="field.rows[i]" @input="sync" />
          <button @click="field.rows.splice(i,1); sync()">🗑</button>
        </div>
        <button class="btn-add" @click="field.rows.push('新行'); sync()">+ 添加行</button>
        <div class="section-title" style="margin-top:12px">列设置</div>
        <div v-for="(col, i) in field.cols" :key="'c'+i" class="option-row">
          <input v-model="field.cols[i]" @input="sync" />
          <button @click="field.cols.splice(i,1); sync()">🗑</button>
        </div>
        <button class="btn-add" @click="field.cols.push('新列'); sync()">+ 添加列</button>
      </section>
    </template>
  </aside>
</template>

<script setup>
import { computed } from 'vue'
import { useDesignerStore } from '../../stores/designer'

const store = useDesignerStore()
const field = computed(() => store.activeField)
const hasOptions = computed(() => ['radio','checkbox','select'].includes(field.value?.type))
// 公式可引用数字字段和日期字段
const refFields = computed(() =>
  store.fields.filter(f => f.id !== field.value?.id && ['number','formula','date'].includes(f.type))
)
const numberFields = refFields  // 保持兼容
const otherFields = computed(() => store.fields.filter(f => f.id !== field.value?.id))

const DATE_FNS = [
  { label: 'TODAY()', tpl: 'TODAY()' },
  { label: 'DATEDIFF(日期1, 日期2)', tpl: 'DATEDIFF({}, {})' },
  { label: 'YEAR(日期)', tpl: 'YEAR({})' },
  { label: 'MONTH(日期)', tpl: 'MONTH({})' },
  { label: 'DAY(日期)', tpl: 'DAY({})' },
  { label: 'DATEFORMAT(日期, 格式)', tpl: "DATEFORMAT({}, 'YYYY-MM-DD')" },
]

function sync() {
  if (field.value) {
    const id = field.value.id
    const idx = store.fields.findIndex(f => f.id === id)
    if (idx !== -1) {
      // 深拷贝确保 linkageRules 等嵌套数组完整写入，不残留旧引用
      store.fields[idx] = JSON.parse(JSON.stringify(field.value))
    }
  }
}
function addOption() { field.value.options.push('新选项'); sync() }
function removeOption(i) { field.value.options.splice(i, 1); sync() }
function addLinkageRule() {
  if (!field.value.linkageRules) field.value.linkageRules = []
  field.value.linkageRules.push({ sourceFieldId: '', operator: 'eq', value: '', action: 'show' })
  sync()
}
function removeLinkageRule(i) { field.value.linkageRules.splice(i, 1); sync() }
function insertRef(fieldId) {
  field.value.formula = (field.value.formula || '') + `{${fieldId}}`
  sync()
}
function insertFn(tpl) {
  field.value.formula = (field.value.formula || '') + tpl
  sync()
}
</script>

<style scoped>
.property-panel {
  width: 260px; min-width: 260px; background: #fff;
  border-left: 1px solid #e8e8e8; overflow-y: auto; padding: 12px 0;
}
.panel-title { font-size: 13px; font-weight: 600; color: #333; padding: 0 16px 8px; }
.empty-tip { color: #bbb; font-size: 13px; text-align: center; padding: 40px 16px; }
.empty-tip.small { padding: 8px 0; font-size: 12px; }
.section { padding: 12px 16px; border-bottom: 1px solid #f0f0f0; }
.section-title {
  font-size: 12px; font-weight: 600; color: #888; margin-bottom: 10px;
  display: flex; justify-content: space-between; align-items: center;
}
.prop-item { display: flex; flex-direction: column; gap: 4px; margin-bottom: 10px; font-size: 13px; color: #555; }
.prop-item.row { flex-direction: row; align-items: center; justify-content: space-between; }
.prop-item input[type="text"],
.prop-item input[type="number"],
.prop-item select {
  padding: 5px 8px; border: 1px solid #d9d9d9; border-radius: 4px; font-size: 13px; width: 100%;
}
.prop-item input[type="checkbox"] { width: 16px; height: 16px; cursor: pointer; }
.option-row { display: flex; gap: 6px; margin-bottom: 6px; }
.option-row input { flex: 1; padding: 4px 8px; border: 1px solid #d9d9d9; border-radius: 4px; font-size: 13px; }
.option-row button { background: none; border: none; cursor: pointer; color: #999; }
.option-row button:hover { color: #ef4444; }
.btn-add {
  width: 100%; padding: 5px; border: 1px dashed #d9d9d9;
  border-radius: 4px; background: none; cursor: pointer; font-size: 12px; color: #666;
}
.btn-add:hover { border-color: #4f46e5; color: #4f46e5; }
.btn-add-small {
  background: none; border: 1px solid #d9d9d9; border-radius: 4px;
  padding: 1px 8px; font-size: 11px; cursor: pointer; color: #666;
}
.btn-add-small:hover { border-color: #4f46e5; color: #4f46e5; }
.formula-tip { font-size: 11px; color: #999; margin-bottom: 8px; line-height: 1.6; }
.formula-tip code { background: #f0f0f0; padding: 1px 4px; border-radius: 2px; font-size: 10px; }
.field-refs, .fn-list { margin-top: 8px; }
.refs-title { font-size: 11px; color: #999; margin-bottom: 4px; }
.ref-tag {
  display: inline-flex; align-items: center; gap: 4px;
  background: #f0f0ff; border-radius: 4px; padding: 2px 8px;
  font-size: 12px; cursor: pointer; margin: 2px;
}
.ref-tag:hover { background: #e0e7ff; }
.ref-tag code { color: #4f46e5; font-size: 11px; }
.fn-tag { background: #f0fff4; }
.fn-tag:hover { background: #dcfce7; }
.linkage-rule {
  background: #f8f8ff; border: 1px solid #e0e7ff;
  border-radius: 6px; padding: 10px; margin-bottom: 8px;
}
.rule-header {
  display: flex; justify-content: space-between; align-items: center;
  font-size: 12px; font-weight: 600; color: #4f46e5; margin-bottom: 8px;
}
.rule-header button { background: none; border: none; cursor: pointer; color: #999; font-size: 12px; }
.rule-header button:hover { color: #ef4444; }
</style>
