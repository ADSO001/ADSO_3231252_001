import express from 'express';
import { verificarWebhookWhatsApp, recibirWebhookWhatsApp } from '../controllers/whatsappController.js';

const router = express.Router();

router.get('/webhook/whatsapp', verificarWebhookWhatsApp);
router.post('/webhook/whatsapp', recibirWebhookWhatsApp);

export default router;