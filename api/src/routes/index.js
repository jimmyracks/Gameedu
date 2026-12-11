import { Router } from 'express'
import authRoutes from './auth.routes.js'
import healthRoutes from './health.routes.js'
import mobileRoutes from './mobile.routes.js'
import teacherRoutes from './teacher.routes.js'

const router = Router()

router.use('/health', healthRoutes)
router.use('/auth', authRoutes)
router.use('/mobile', mobileRoutes)
router.use(teacherRoutes)

export default router
