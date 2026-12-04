import { 
  getAuth, 
  createUserWithEmailAndPassword, 
  signInWithEmailAndPassword, 
  signOut 
} from '@react-native-firebase/auth';

// Initialize the auth instance
const auth = getAuth();

// Register New User
export const registerUser = async (email, password) => {

  const currentProject = auth.app.options.projectId;
  console.log("Firebase projectid:", currentProject);
  try {
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    console.log('User account created & signed in!', userCredential.user.uid);
    return { success: true, user: userCredential.user };
  } catch (error) {
    console.error('Sign up error:', error.message);
    return { success: false, error: error.message };
  }
};

// LOgin Existing User
export const loginUser = async (email, password) => {
  try {
    const userCredential = await signInWithEmailAndPassword(auth, email, password);
    console.log('User logged in!', userCredential.user.uid);
    return { success: true, user: userCredential.user };
  } catch (error) {
    console.error('Login error:', error.message);
    return { success: false, error: error.message };
  }
};

//  Sign Out User
export const logoutUser = async () => {
  try {
    await signOut(auth);
    console.log('User signed out!');
    return { success: true };
  } catch (error) {
    console.error('Sign out error:', error.message);
    return { success: false, error: error.message };
  }
};