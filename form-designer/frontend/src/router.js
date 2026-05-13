import { createRouter, createWebHistory } from 'vue-router'
import FormList from './views/FormList.vue'
import Designer from './views/Designer.vue'
import FillForm from './views/FillForm.vue'
import Submissions from './views/Submissions.vue'
import PushConfig from './views/PushConfig.vue'

export default createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', component: FormList },
    { path: '/designer', component: Designer },
    { path: '/designer/:id', component: Designer },
    { path: '/fill/:id', component: FillForm },
    { path: '/submissions/:id', component: Submissions },
    { path: '/push/:id', component: PushConfig }
  ]
})
