const dotenv = require('dotenv');

// Konfiguracja środowiska i bazy danych
// Upewnij się, że plik .env jest w folderze głównym backend/
dotenv.config();

if (!process.env.JWT_SECRET) {
    console.error('Brak JWT_SECRET w pliku .env - serwer nie wystartuje bez klucza do podpisywania tokenów.');
    process.exit(1);
}

const connectDB = require('./config/db');
const app = require('./app');

connectDB();

// Uruchomienie serwera
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
    console.log(`🌍 Serwer śmiga na porcie ${PORT}`);
});
