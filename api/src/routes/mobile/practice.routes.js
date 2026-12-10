import { Router } from 'express'
import * as practiceController from '../../controllers/mobile/practice.controller.js'

const router = Router()

router.get('/latihan', practiceController.list)
router.post('/latihan/:kuisId/mulai', practiceController.start)
router.post('/latihan/percobaan/:id/jawab', practiceController.submitAnswer)
router.get('/latihan/percobaan/:id/hasil', practiceController.result)

export default router
