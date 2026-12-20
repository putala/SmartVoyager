import type { NativeStackScreenProps } from '@react-navigation/native-stack';

// Ekrany aplikacji i parametry, które dostają przy nawigacji
export type RootStackParamList = {
    Home: undefined;
    AddTrip: undefined;
    TripDetails: { id: string };
    EditTrip: { id: string };
    Profile: undefined;
    Settings: undefined;
    UserPreferences: undefined;
    Login: undefined;
    Register: undefined;
};

export type ScreenProps<Name extends keyof RootStackParamList> = NativeStackScreenProps<RootStackParamList, Name>;
