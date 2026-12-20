export interface User {
    _id: string;
    username: string;
    email: string;
    role: 'user' | 'admin';
    preferences?: {
        interests: string[];
        travelStyle: {
            avoidPaidAttractions: boolean;
            onlyHiddenGems: boolean;
            kidFriendly: boolean;
            disabilityAccess: boolean;
            preferWalking: boolean;
        };
        personalNotes: string;
    };
}

export interface Waypoint {
    _id: string;
    name: string;
    address?: string;
    location?: { lat: number; lng: number };
    description?: string;
    order_index: number;
    visited: boolean;
    openingHours?: string;
    website?: string;
    wikipedia?: string;
    verified?: boolean;
    narration?: string[];
}

// Część opowieści przewodnika; text jest null, gdy opowieść ma mniej części
export interface NarrationPart {
    text: string | null;
    partCount: number;
}

export interface Trip {
    _id: string;
    title: string;
    origin: { address: string; lat?: number; lng?: number };
    destination: { address: string; lat?: number; lng?: number };
    startDate?: string;
    endDate?: string;
    startTime?: string;
    endTime?: string;
    isFavorite?: boolean;
    budget: number;
    description?: string;
    status: 'planowana' | 'w trakcie' | 'zakończona';
    aiSettings: {
        stayMinutes: number;
        maxDetourKm: number;
        numberOfPoints: number;
        storyMinutes?: number;
    };
    waypoints?: Waypoint[]; // Virtual populate z backendu
}

// Widoki administratora dostają wycieczkę z danymi właściciela, a punkt trasy z tytułem wycieczki
export interface AdminTrip extends Trip {
    user?: Pick<User, '_id' | 'username' | 'email'>;
}

export interface AdminWaypoint extends Waypoint {
    trip?: { _id: string; title: string };
}