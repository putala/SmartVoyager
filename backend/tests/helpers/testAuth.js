const jwt = require('jsonwebtoken');

const TEST_JWT_SECRET = 'test-secret-only-for-jest';

let userCounter = 0;

/**
 * Użytkownik i token JWT jak po zalogowaniu, bez zapisu do bazy.
 * Middleware protect i usługi sprawdzają pola id/_id oraz role.
 */
const createAuthUser = ({ role = 'user', preferences } = {}) => {
    userCounter += 1;
    const id = `64b000000000000000000${String(userCounter).padStart(3, '0')}`;
    const user = {
        _id: id,
        id,
        username: `tester${userCounter}`,
        email: `tester${userCounter}@test.pl`,
        role,
        preferences: preferences || {
            interests: ['historia', 'muzea'],
            travelStyle: {},
            personalNotes: '',
        },
    };
    const token = jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '1h' });
    return { user, token };
};

module.exports = { TEST_JWT_SECRET, createAuthUser };
