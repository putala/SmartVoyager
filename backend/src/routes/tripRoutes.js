const express = require('express');
const { body, param, validationResult } = require('express-validator');
const rateLimit = require('express-rate-limit');
const router = express.Router();
const {
    createTrip,
    getTrips,
    getTrip,
    updateTrip,
    deleteTrip,
    addWaypoint,
    getWaypointsByTrip,
    updateWaypoint,
    deleteWaypoint,
    deleteAllWaypoints,
    getAllTripsAdmin,
    getAllWaypointsAdmin,
    generateAITrip,
    getNarrationPart,
    deleteNarration
} = require('../controllers/tripController');

const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');

// Middleware do łapania błędów walidacji
const validate = (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }
    next();
};

// --- TRASY ADMINISTRACYJNE ---
// Pobiera wszystkie wycieczki wszystkich użytkowników
router.get('/admin/all', protect, authorize('admin'), getAllTripsAdmin);

// ZMIANA: Usunięto /all, aby pasowało do frontendu: /api/trips/admin/waypoints
router.get('/admin/waypoints', protect, authorize('admin'), getAllWaypointsAdmin);

// --- TRASY UŻYTKOWNIKA (WYCIECZKI) ---
router.route('/')
    .get(protect, getTrips)
    .post(protect, [
        body('title').notEmpty().withMessage('Tytuł nie może być pusty'),
        body('destination.address').notEmpty().withMessage('Cel podróży (adres) jest wymagany'),
        body('budget')
            .optional({ checkFalsy: true })
            .isNumeric()
            .withMessage('Budżet musi być liczbą')
    ], validate, createTrip);

// Generowanie korzysta z limitu Groq i publicznych serwerów OpenStreetMap, więc jest ograniczone na użytkownika
const generateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    keyGenerator: (req) => req.user.id,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { success: false, message: 'Zbyt wiele generowań trasy. Spróbuj ponownie za kilka minut.' },
});

router.post('/:id/generate', protect, generateLimiter, generateAITrip);

router.route('/:id')
    .get(protect, getTrip)
    .put(protect, updateTrip)
    .delete(protect, deleteTrip);

// --- ZARZĄDZANIE PUNKTAMI TRASY (WAYPOINTS) ---

// Trasa: /api/trips/:tripId/waypoints
router.route('/:tripId/waypoints')
    .get(protect, getWaypointsByTrip)
    .post(protect, [
        body('name').notEmpty().withMessage('Nazwa punktu jest wymagana'),
        body('order_index').optional().isNumeric().withMessage('Kolejność musi być liczbą')
    ], validate, addWaypoint)
    .delete(protect, deleteAllWaypoints);

// Trasa: /api/trips/waypoints/:id
router.route('/waypoints/:id')
    .put(protect, updateWaypoint)
    .delete(protect, deleteWaypoint);

// Lektor pobiera kolejne części opowieści w trakcie słuchania, więc limit jest wyższy niż przy generowaniu trasy
const narrationLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 40,
    keyGenerator: (req) => req.user.id,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { success: false, message: 'Zbyt wiele zapytań o opowieść przewodnika. Spróbuj ponownie za kilka minut.' },
});

// Trasa: /api/trips/waypoints/:id/narration/:part
router.post('/waypoints/:id/narration/:part', protect, narrationLimiter, [
    param('part').isInt({ min: 0, max: 50 }).withMessage('Numer części musi być liczbą od 0'),
], validate, getNarrationPart);

// Trasa: /api/trips/waypoints/:id/narration
router.delete('/waypoints/:id/narration', protect, deleteNarration);

module.exports = router;