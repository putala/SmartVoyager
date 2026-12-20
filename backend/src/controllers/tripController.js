const tripService = require('../services/tripService');
const { sendError } = require('../utils/sendError');

exports.createTrip = async (req, res) => {
    try {
        const trip = await tripService.createSmartTrip(req.body, req.user.id);
        res.status(201).json({ success: true, data: trip });
    } catch (err) {
        sendError(res, err, 400);
    }
};

exports.getTrips = async (req, res) => {
    try {
        const trips = await tripService.getUserTrips(req.user.id);
        res.status(200).json({ success: true, count: trips.length, data: trips });
    } catch (err) {
        sendError(res, err);
    }
};

exports.getTrip = async (req, res) => {
    try {
        const trip = await tripService.getSingleTrip(req.params.id, req.user);
        res.status(200).json({ success: true, data: trip });
    } catch (err) {
        sendError(res, err, 404);
    }
};

exports.updateTrip = async (req, res) => {
    try {
        const trip = await tripService.updateTripData(req.params.id, req.body, req.user);
        res.status(200).json({ success: true, data: trip });
    } catch (err) {
        sendError(res, err);
    }
};

exports.deleteTrip = async (req, res) => {
    try {
        await tripService.deleteTripCascade(req.params.id, req.user);
        res.status(200).json({ success: true, message: 'Usunięto pomyślnie' });
    } catch (err) {
        sendError(res, err, 404);
    }
};

// --- WAYPOINT CONTROLLERS ---

exports.getWaypointsByTrip = async (req, res) => {
    try {
        const waypoints = await tripService.getWaypointsForTrip(req.params.tripId, req.user);
        res.status(200).json({ success: true, data: waypoints });
    } catch (err) {
        sendError(res, err);
    }
};

exports.addWaypoint = async (req, res) => {
    try {
        const waypoint = await tripService.addSingleWaypoint(req.params.tripId, req.body, req.user);
        res.status(201).json({ success: true, data: waypoint });
    } catch (err) {
        sendError(res, err, 400);
    }
};

exports.updateWaypoint = async (req, res) => {
    try {
        const waypoint = await tripService.updateWaypointData(req.params.id, req.body, req.user);
        res.status(200).json({ success: true, data: waypoint });
    } catch (err) {
        sendError(res, err);
    }
};

exports.deleteWaypoint = async (req, res) => {
    try {
        await tripService.removeWaypoint(req.params.id, req.user);
        res.status(200).json({ success: true, message: 'Punkt usunięty' });
    } catch (err) {
        sendError(res, err);
    }
};

exports.deleteAllWaypoints = async (req, res) => {
    try {
        await tripService.removeAllWaypointsFromTrip(req.params.tripId, req.user);

        res.status(200).json({
            success: true,
            message: 'Wszystkie punkty trasy zostały usunięte'
        });
    } catch (err) {
        sendError(res, err);
    }
};

// --- ADMIN CONTROLLERS ---

exports.getAllTripsAdmin = async (req, res) => {
    try {
        const trips = await tripService.adminGetAllTrips();
        res.status(200).json({ success: true, data: trips });
    } catch (err) {
        sendError(res, err);
    }
};

exports.getAllWaypointsAdmin = async (req, res) => {
    try {
        const waypoints = await tripService.adminGetAllWaypoints();
        res.status(200).json({ success: true, data: waypoints });
    } catch (err) {
        sendError(res, err);
    }
};

// --- AI ---

exports.generateAITrip = async (req, res) => {
    try {
        const waypoints = await tripService.generateAIWaypoints(req.params.id, req.user);
        res.status(200).json({ success: true, data: waypoints });
    } catch (err) {
        sendError(res, err);
    }
};

exports.getNarrationPart = async (req, res) => {
    try {
        const part = await tripService.getNarrationPart(req.params.id, Number(req.params.part), req.user);
        res.status(200).json({ success: true, data: part });
    } catch (err) {
        sendError(res, err);
    }
};

exports.deleteNarration = async (req, res) => {
    try {
        await tripService.removeNarration(req.params.id, req.user);
        res.status(200).json({ success: true, message: 'Opowieść przewodnika usunięta' });
    } catch (err) {
        sendError(res, err);
    }
};