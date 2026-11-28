import mongoose from 'mongoose';

// users(id, username, password, role, display_name, email)
// `uid` is the small numeric profile ID used by /profile/:id (V4).
const userSchema = new mongoose.Schema({
  uid: { type: Number, required: true, unique: true },
  username: { type: String, required: true, unique: true },
  password: { type: String, required: true }, // FIX (V1): salted scrypt hash "scrypt$salt$hash"
  role: { type: String, required: true, enum: ['user', 'admin'] },
  display_name: { type: String, required: true },
  email: { type: String, required: true },
  marker: { type: String, required: true }, // unique dummy marker per profile
});

export default mongoose.model('User', userSchema);
