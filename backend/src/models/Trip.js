const mongoose = require('mongoose');

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

const tripSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    title: {
        type: String,
        required: [true, 'Tytuł wycieczki jest wymagany'],
        trim: true
    },
    // --- NOWE POLE: ULUBIONE ---
    isFavorite: {
        type: Boolean,
        default: false
    },
    origin: {
        address: { type: String, default: 'Obecna lokalizacja' },
        lat: { type: Number },
        lng: { type: Number }
    },
    destination: {
        address: { type: String, required: [true, 'Cel podróży jest wymagany'] },
        lat: { type: Number },
        lng: { type: Number }
    },
    startDate: { type: Date },
    endDate: { type: Date },
    // Godziny wyjazdu i powrotu w formacie HH:MM, ograniczają czas na zwiedzanie
    startTime: { type: String, match: [TIME_PATTERN, 'Godzina musi mieć format HH:MM'] },
    endTime: { type: String, match: [TIME_PATTERN, 'Godzina musi mieć format HH:MM'] },
    budget: {
        type: Number,
        default: 0,
        min: [0, 'Budżet nie może być ujemny']
    },
    description: { type: String },
    status: {
        type: String,
        enum: ['planowana', 'w trakcie', 'zakończona'],
        default: 'planowana'
    },
    aiSettings: {
        // Czas zwiedzania jednego przystanku w minutach
        stayMinutes: {
            type: Number,
            min: 30,
            max: 300,
            default: 90
        },
        // Dopuszczalne zboczenie z drogi w kilometrach
        maxDetourKm: {
            type: Number,
            min: 5,
            max: 100,
            default: 30
        },
        numberOfPoints: {
            type: Number,
            min: 1,
            max: 20,
            default: 10
        },
        // Długość opisów względem standardowej: poniżej 1 krótsze opisy w planie,
        // powyżej 1 dodatkowa opowieść przewodnika generowana dla przystanku na żądanie
        descriptionScale: {
            type: Number,
            min: 0.5,
            max: 20,
            default: 1
        },
        searchMode: {
            type: String,
            default: 'along-route'
        },
        tripStyle: {
            type: String,
            default: 'leisure'
        }
    }
}, {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
});

// Czas trwania
tripSchema.virtual('duration').get(function() {
    if (this.startDate && this.endDate) {
        const diffInMs = Math.abs(this.endDate - this.startDate);
        return Math.ceil(diffInMs / (1000 * 60 * 60 * 24)) || 1;
    }
    return 0;
});

// Relacja z punktami trasy
tripSchema.virtual('waypoints', {
    ref: 'Waypoint',
    localField: '_id',
    foreignField: 'trip'
});

module.exports = mongoose.models.Trip || mongoose.model('Trip', tripSchema);