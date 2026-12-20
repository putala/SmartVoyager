const Trip = require('../models/Trip');
const Waypoint = require('../models/Waypoint');
const aiService = require('./aiService');
const { narrationPlan } = require('./planning/narration');
const { DEFAULT_STORY_MINUTES } = require('./planning/tripSettings');

/**
 * Weryfikacja praw własności do zasobu (Trip lub Waypoint)
 * Sprawdza, czy użytkownik jest właścicielem lub posiada rolę admina
 */
const checkOwnership = (resource, user) => {
    if (!resource) throw new Error('Nie znaleziono zasobu');

    // Waypoint po populate('trip') ma strukturę resource.trip.user
    const ownerId = resource.user ? resource.user.toString() : resource.trip?.user?.toString();

    if (ownerId !== user.id && user.role !== 'admin') {
        throw new Error('Brak uprawnień');
    }
};

// Pola, które klient może ustawić. Reszta (właściciel, identyfikatory, operatory MongoDB typu $set,
// dane potwierdzone w OpenStreetMap) jest pomijana, bo ustawia je wyłącznie serwer.
const TRIP_FIELDS = [
    'title', 'origin', 'destination', 'startDate', 'endDate', 'startTime', 'endTime',
    'budget', 'description', 'status', 'isFavorite', 'aiSettings',
];
const WAYPOINT_FIELDS = ['name', 'address', 'location', 'description', 'order_index', 'visited'];

/**
 * Data zakończenia nie może być wcześniejsza niż data rozpoczęcia
 */
const checkDateOrder = ({ startDate, endDate }) => {
    if (startDate && endDate && new Date(endDate) < new Date(startDate)) {
        const error = new Error('Data zakończenia nie może być wcześniejsza niż data rozpoczęcia');
        error.status = 400;
        throw error;
    }
};

/**
 * Tylko dozwolone pola z danych od klienta
 */
const pickFields = (data = {}, allowed) => Object.fromEntries(
    allowed.filter(key => Object.hasOwn(data, key)).map(key => [key, data[key]])
);

/**
 * Pobieranie wszystkich wycieczek konkretnego użytkownika
 */
exports.getUserTrips = async (userId) => {
    return await Trip.find({ user: userId })
        .populate({ path: 'waypoints', options: { sort: { 'order_index': 1 } } })
        .sort('-createdAt');
};

/**
 * Pobieranie szczegółów pojedynczej wycieczki wraz z autoryzacją dostępu
 */
exports.getSingleTrip = async (tripId, user) => {
    const trip = await Trip.findById(tripId).populate({
        path: 'waypoints',
        options: { sort: { 'order_index': 1 } }
    });
    checkOwnership(trip, user);
    return trip;
};

/**
 * Tworzenie nowej wycieczki w bazie danych
 */
exports.createSmartTrip = async (tripData, userId) => {
    const fields = pickFields(tripData, TRIP_FIELDS);
    checkDateOrder(fields);
    return await Trip.create({ ...fields, user: userId });
};

/**
 * Aktualizacja danych wycieczki z weryfikacją uprawnień
 */
exports.updateTripData = async (tripId, updateData, user) => {
    const trip = await Trip.findById(tripId);
    checkOwnership(trip, user);
    const fields = pickFields(updateData, TRIP_FIELDS);
    // Zmiana jednej z dat jest sprawdzana względem drugiej, już zapisanej
    checkDateOrder({
        startDate: fields.startDate ?? trip.startDate,
        endDate: fields.endDate ?? trip.endDate,
    });
    return await Trip.findByIdAndUpdate(tripId, fields, { new: true, runValidators: true });
};

/**
 * Kaskadowe usuwanie wycieczki (najpierw punkty trasy, potem wycieczka)
 */
exports.deleteTripCascade = async (tripId, user) => {
    const trip = await Trip.findById(tripId);
    checkOwnership(trip, user);
    await Waypoint.deleteMany({ trip: tripId });
    return await trip.deleteOne();
};

// --- LOGIKA PUNKTÓW TRASY (WAYPOINTS) ---

/**
 * Pobieranie wszystkich przystanków przypisanych do danej wycieczki
 */
exports.getWaypointsForTrip = async (tripId, user) => {
    const trip = await Trip.findById(tripId);
    checkOwnership(trip, user);
    return await Waypoint.find({ trip: tripId }).sort('order_index');
};

/**
 * Ręczne dodawanie pojedynczego przystanku do wycieczki
 */
exports.addSingleWaypoint = async (tripId, waypointData, user) => {
    const trip = await Trip.findById(tripId);
    checkOwnership(trip, user);
    return await Waypoint.create({ ...pickFields(waypointData, WAYPOINT_FIELDS), trip: tripId });
};

/**
 * Aktualizacja danych konkretnego przystanku
 */
exports.updateWaypointData = async (waypointId, updateData, user) => {
    const waypoint = await Waypoint.findById(waypointId).populate('trip');
    checkOwnership(waypoint, user);
    return await Waypoint.findByIdAndUpdate(waypointId, pickFields(updateData, WAYPOINT_FIELDS), { new: true, runValidators: true });
};

/**
 * Usuwanie pojedynczego przystanku z trasy
 */
exports.removeWaypoint = async (waypointId, user) => {
    const waypoint = await Waypoint.findById(waypointId).populate('trip');
    checkOwnership(waypoint, user);
    return await waypoint.deleteOne();
};

/**
 * Masowe usuwanie wszystkich przystanków z konkretnej wycieczki
 */
exports.removeAllWaypointsFromTrip = async (tripId, user) => {
    const trip = await Trip.findById(tripId);
    checkOwnership(trip, user);
    return await Waypoint.deleteMany({ trip: tripId });
};

/**
 * Część opowieści przewodnika o przystanku. Gotowe części są brane z bazy, brakująca jest generowana
 * i dopisywana. Klient pobiera części po kolei, więc nie można pominąć wcześniejszej.
 */
exports.getNarrationPart = async (waypointId, partIndex, user) => {
    const waypoint = await Waypoint.findById(waypointId).populate('trip');
    checkOwnership(waypoint, user);

    // Rozpoczęta opowieść zachowuje swoją długość; nowe ustawienie suwaka dotyczy dopiero kolejnej
    const parts = waypoint.narration || [];
    const minutes = parts.length > 0
        ? waypoint.narrationMinutes
        : waypoint.trip.aiSettings?.storyMinutes ?? DEFAULT_STORY_MINUTES;
    const plannedCount = narrationPlan(minutes).partCount;
    // Zapisana część wraca nawet wtedy, gdy stara długość nie mieści się już w aktualnym suwaku
    const partCount = Math.max(plannedCount, parts.length);
    if (parts[partIndex]) return { text: parts[partIndex], partCount };
    if (partIndex >= plannedCount) return { text: null, partCount: plannedCount };
    if (partIndex > parts.length) {
        const error = new Error('Najpierw trzeba pobrać wcześniejsze części opowieści');
        error.status = 400;
        throw error;
    }

    const text = await aiService.generateNarrationPart(waypoint, minutes, partIndex, user.preferences);
    await Waypoint.findByIdAndUpdate(waypointId, { narration: [...parts, text], narrationMinutes: minutes });
    return { text, partCount };
};

/**
 * Usunięcie opowieści przewodnika; kolejne wygenerowanie tworzy ją od nowa według aktualnego suwaka
 */
exports.removeNarration = async (waypointId, user) => {
    const waypoint = await Waypoint.findById(waypointId).populate('trip');
    checkOwnership(waypoint, user);
    await Waypoint.findByIdAndUpdate(waypointId, { narration: [], $unset: { narrationMinutes: 1 } });
};

// --- FUNKCJE ADMINISTRACYJNE ---

/**
 * Pobieranie wszystkich wycieczek w systemie (Widok Admina)
 */
exports.adminGetAllTrips = async () => {
    return await Trip.find().populate('user', 'username email').populate('waypoints');
};

/**
 * Pobieranie wszystkich przystanków w systemie (Widok Admina)
 */
exports.adminGetAllWaypoints = async () => {
    return await Waypoint.find().populate('trip', 'title');
};

// --- LOGIKA AI ---

/**
 * Generowanie trasy przez AI, czyszczenie starych punktów i zapis nowych w bazie
 */
exports.generateAIWaypoints = async (tripId, user) => {
    const trip = await Trip.findById(tripId);
    checkOwnership(trip, user);

    const suggestedPoints = await aiService.generateWaypoints(trip, user);

    // Stare punkty znikają dopiero po zapisaniu nowych, więc błąd zapisu nie zostawia wycieczki bez trasy
    const created = await Promise.all(suggestedPoints.map(point => Waypoint.create({ ...point, trip: tripId })));
    await Waypoint.deleteMany({ trip: tripId, _id: { $nin: created.map(point => point._id) } });
    return created;
};