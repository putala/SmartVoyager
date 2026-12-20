// Błędy rzucane przez serwisy przełożone na kody HTTP. Serwis może też podać kod w `err.status`,
// pozostałe błędy dostają kod podany przez kontroler.
const STATUS_BY_MESSAGE = {
    'Brak uprawnień': 403,
    'Nie znaleziono zasobu': 404,
};

const NOT_FOUND = 'Nie znaleziono zasobu';

/**
 * Odpowiedź z błędem w jednym kształcie dla całego API: { success: false, message }
 */
const sendError = (res, err, fallbackStatus = 500) => {
    // Nieprawidłowy identyfikator w adresie oznacza zasób, którego nie ma
    if (err.name === 'CastError') {
        return res.status(404).json({ success: false, message: NOT_FOUND });
    }
    const status = STATUS_BY_MESSAGE[err.message]
        || err.status
        || (err.name === 'ValidationError' ? 400 : fallbackStatus);
    return res.status(status).json({ success: false, message: err.message });
};

module.exports = { sendError };
