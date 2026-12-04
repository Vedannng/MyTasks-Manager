import React, {useEffect, useState} from 'react';

import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

import {
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
} from '@react-native-firebase/auth';

import {
  getFirestore,
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp,
} from '@react-native-firebase/firestore';

// Task data structure
type Task = {
  id: string;
  title: string;
  description: string;
  done: boolean;
  createdAt?: any;
};

// Main App
export default function App() {
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Check whether the user is already signed in
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(getAuth(), currentUser => {
      setUser(currentUser);
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  // Show loading screen while checking authentication
  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#2563eb" />
        <Text style={styles.normalText}>Loading...</Text>
      </View>
    );
  }

  // Protect Home and Add Task screens
  if (!user) {
    return <LoginScreen />;
  }

  return <HomeScreen user={user} />;
}

// LOGIN / REGISTER SCREEN
function LoginScreen() {
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const handleAuth = async () => {
    const cleanEmail = email.trim();

    if (!cleanEmail || !password.trim()) {
      Alert.alert('Validation Error', 'Please enter email and password.');
      return;
    }

    if (password.length < 6 && isRegister) {
      Alert.alert(
        'Validation Error',
        'Password must contain at least 6 characters.',
      );
      return;
    }

    try {
      setBusy(true);

      if (isRegister) {
        await createUserWithEmailAndPassword(
          getAuth(),
          cleanEmail,
          password,
        );

        Alert.alert('Success', 'Registration successful!');
      } else {
        await signInWithEmailAndPassword(
          getAuth(),
          cleanEmail,
          password,
        );
      }

      // The authentication listener automatically opens Home.
    } catch (error: any) {
      let message = 'Something went wrong. Please try again.';

      if (error.code === 'auth/email-already-in-use') {
        message = 'This email is already registered.';
      } else if (
        error.code === 'auth/invalid-credential' ||
        error.code === 'auth/wrong-password' ||
        error.code === 'auth/user-not-found'
      ) {
        message = 'Incorrect email or password.';
      } else if (error.code === 'auth/invalid-email') {
        message = 'Please enter a valid email address.';
      } else if (error.code === 'auth/weak-password') {
        message = 'Please choose a stronger password.';
      } else if (error.code === 'auth/network-request-failed') {
        message = 'Network error. Check your internet connection.';
      }

      Alert.alert('Authentication Error', message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.authContainer}
          keyboardShouldPersistTaps="handled">

          <Text style={styles.logo}>MyTasks</Text>

          <Text style={styles.heading}>
            {isRegister ? 'Create Account' : 'Welcome Back'}
          </Text>

          <Text style={styles.subtitle}>
            {isRegister
              ? 'Register to manage your personal tasks.'
              : 'Sign in to continue to your tasks.'}
          </Text>

          <Text style={styles.label}>Email</Text>

          <TextInput
            style={styles.input}
            placeholder="Enter your email"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
          />

          <Text style={styles.label}>Password</Text>

          <TextInput
            style={styles.input}
            placeholder="Enter your password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
          />

          <TouchableOpacity
            style={styles.primaryButton}
            onPress={handleAuth}
            disabled={busy}>

            {busy ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <Text style={styles.buttonText}>
                {isRegister ? 'REGISTER' : 'LOGIN'}
              </Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.switchButton}
            onPress={() => setIsRegister(!isRegister)}>

            <Text style={styles.switchText}>
              {isRegister
                ? 'Already have an account? Login'
                : 'New user? Register'}
            </Text>
          </TouchableOpacity>

        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// HOME SCREEN
function HomeScreen({user}: {user: any}) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [showAddTask, setShowAddTask] = useState(false);
  const [tasksLoading, setTasksLoading] = useState(true);

  // Each user gets a separate Firestore task collection.
  const db = getFirestore();

const tasksRef = collection(
  db,
  'users',
  user.uid,
  'tasks',
);

  // Listen for live database updates.
  useEffect(() => {
  const tasksQuery = query(
    tasksRef,
    orderBy('createdAt', 'desc'),
  );

  const unsubscribe = onSnapshot(
    tasksQuery,
    snapshot => {
      const taskList: Task[] = snapshot.docs.map(docSnap => {
        const data = docSnap.data();

        return {
          id: docSnap.id,
          title: data.title,
          description: data.description || '',
          done: data.done ?? false,
          createdAt: data.createdAt,
        };
      });

      setTasks(taskList);
      setTasksLoading(false);
    },
    error => {
      console.log(
        'Firestore error:',
        error.message,
      );

      setTasksLoading(false);
      Alert.alert('Error', 'Unable to load tasks.');
    },
  );

  return unsubscribe;
}, [tasksRef]);

  const completedTasks = tasks.filter(task => task.done).length;

  const toggleTask = async (task: Task) => {
  try {
    await updateDoc(
      doc(db, 'users', user.uid, 'tasks', task.id),
      {
        done: !task.done,
      },
    );
  } catch (error) {
    Alert.alert('Error', 'Could not update task.');
  }
};

  const deleteTask = (taskId: string) => {
    Alert.alert('Delete Task', 'Are you sure you want to delete this task?', [
      {text: 'Cancel', style: 'cancel'},
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteDoc(
  doc(db, 'users', user.uid, 'tasks', taskId),
);
          } catch (error) {
            Alert.alert('Error', 'Could not delete task.');
          }
        },
      },
    ]);
  };

  const logout = async () => {
    try {
      await signOut(getAuth());
    } catch (error) {
      Alert.alert('Error', 'Could not log out.');
    }
  };

  if (showAddTask) {
  return (
    <AddTaskScreen
      tasksRef={tasksRef}
      onBack={() => {
        console.log('Returning to Home');
        setShowAddTask(false);
      }}
    />
  );
}

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />

      <View style={styles.homeHeader}>
        <View style={styles.flex}>
          <Text style={styles.logo}>MyTasks</Text>

          <Text style={styles.userEmail}>
            Hi, {user.email}
          </Text>
        </View>

        <TouchableOpacity onPress={logout} style={styles.logoutButton}>
          <Text style={styles.logoutText}>Logout</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.summaryCard}>
        <Text style={styles.summaryTitle}>Your Progress</Text>

        <Text style={styles.summaryCount}>
          {completedTasks} of {tasks.length} tasks completed
        </Text>

        <View style={styles.progressBackground}>
          <View
            style={[
              styles.progressFill,
              {
                width:
                  tasks.length === 0
                    ? '0%'
                    : `${(completedTasks / tasks.length) * 100}%`,
              },
            ]}
          />
        </View>
      </View>

      <View style={styles.listHeader}>
        <Text style={styles.sectionTitle}>My Tasks</Text>
        <Text style={styles.taskCount}>{tasks.length} total</Text>
      </View>

      {tasksLoading ? (
        <ActivityIndicator
          size="large"
          color="#2563eb"
          style={styles.loader}
        />
      ) : (
        <FlatList
          data={tasks}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <Text style={styles.emptyText}>No tasks yet</Text>
          }
          renderItem={({item}) => (
            <View style={styles.taskCard}>
              <TouchableOpacity
                style={styles.taskMain}
                onPress={() => toggleTask(item)}>

                <View
                  style={[
                    styles.checkbox,
                    item.done && styles.checkboxDone,
                  ]}>
                  {item.done && (
                    <Text style={styles.checkmark}>✓</Text>
                  )}
                </View>

                <View style={styles.flex}>
                  <Text
                    style={[
                      styles.taskTitle,
                      item.done && styles.completedTitle,
                    ]}>
                    {item.title}
                  </Text>

                  {!!item.description && (
                    <Text style={styles.description}>
                      {item.description}
                    </Text>
                  )}

                  <Text
                    style={[
                      styles.status,
                      item.done ? styles.doneStatus : styles.pendingStatus,
                    ]}>
                    {item.done ? 'Done' : 'Not done'}
                  </Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => deleteTask(item.id)}
                style={styles.deleteButton}>
                <Text style={styles.deleteText}>Delete</Text>
              </TouchableOpacity>
            </View>
          )}
        />
      )}

      <TouchableOpacity
        style={styles.fab}
        onPress={() => setShowAddTask(true)}>
        <Text style={styles.fabText}>+</Text>
      </TouchableOpacity>
    </SafeAreaView>
  );
}

// ADD TASK SCREEN
function AddTaskScreen({
  tasksRef,
  onBack,
}: {
  tasksRef: any;
  onBack: () => void;
}) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  const saveTask = async () => {
    const cleanTitle = title.trim();

    if (!cleanTitle) {
      Alert.alert('Validation Error', 'Please enter a task title.');
      return;
    }

    try {
      setSaving(true);

      await addDoc(tasksRef, {
  title: cleanTitle,
  description: description.trim(),
  done: false,
  createdAt: serverTimestamp(),
});

      // Return Home. Firestore updates the list automatically.
      onBack();
    } catch (error: any) {
      console.log('Add task error:', error.code, error.message);

      Alert.alert(
        'Error',
        'Could not save the task. Check your internet and Firestore rules.',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />

      <View style={styles.addHeader}>
  <TouchableOpacity
  onPress={() => {
    console.log('Back button pressed');
    onBack();
  }}
  activeOpacity={0.7}
  style={styles.backButton}
>
  <Text style={styles.backText}>‹ Back</Text>
</TouchableOpacity>

  <Text style={styles.sectionTitle}>Add Task</Text>
</View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.formContainer}
          keyboardShouldPersistTaps="handled">

          <Text style={styles.label}>Task Title *</Text>

          <TextInput
            style={styles.input}
            placeholder="e.g. Finish lab record"
            value={title}
            onChangeText={setTitle}
            maxLength={150}
          />

          <Text style={styles.label}>Description (optional)</Text>

          <TextInput
            style={[styles.input, styles.multilineInput]}
            placeholder="Enter task details"
            value={description}
            onChangeText={setDescription}
            multiline
            textAlignVertical="top"
            maxLength={1000}
          />

          <TouchableOpacity
            style={styles.primaryButton}
            onPress={saveTask}
            disabled={saving}>

            {saving ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <Text style={styles.buttonText}>SAVE TASK</Text>
            )}
          </TouchableOpacity>

        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// STYLES
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },

  flex: {
    flex: 1,
  },

  header: {
  backgroundColor: '#203D63',
  paddingVertical: 14,
  paddingHorizontal: 12,
  width: '100%',
},
headerText: {
  color: '#FFFFFF',
  fontSize: 16,
  fontWeight: 'bold',
},

  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
  },

  normalText: {
    marginTop: 12,
    color: '#475569',
  },

  authContainer: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 24,
  },

  logo: {
    fontSize: 30,
    fontWeight: 'bold',
    color: '#2563eb',
    marginBottom: 12,
  },

  heading: {
    fontSize: 25,
    fontWeight: 'bold',
    color: '#0f172a',
    marginBottom: 8,
  },

  subtitle: {
    fontSize: 14,
    color: '#64748b',
    marginBottom: 28,
  },

  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#334155',
    marginBottom: 8,
    marginTop: 12,
  },

  input: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: '#0f172a',
  },

  multilineInput: {
    minHeight: 120,
  },

  primaryButton: {
    backgroundColor: '#2563eb',
    padding: 15,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 24,
  },

  buttonText: {
    color: '#ffffff',
    fontWeight: 'bold',
    fontSize: 15,
  },

  switchButton: {
    marginTop: 22,
    alignItems: 'center',
  },

  switchText: {
    color: '#2563eb',
    fontSize: 14,
    fontWeight: '600',
  },

  homeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 20,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },

  userEmail: {
    color: '#64748b',
    fontSize: 13,
    marginTop: 2,
  },

  logoutButton: {
    paddingVertical: 9,
    paddingHorizontal: 13,
    borderRadius: 7,
    backgroundColor: '#fee2e2',
  },

  logoutText: {
    color: '#b91c1c',
    fontWeight: 'bold',
  },

  summaryCard: {
    backgroundColor: '#dbeafe',
    margin: 16,
    padding: 18,
    borderRadius: 12,
  },

  summaryTitle: {
    color: '#1e40af',
    fontSize: 15,
    fontWeight: '600',
  },

  summaryCount: {
    fontSize: 23,
    fontWeight: 'bold',
    color: '#1e3a8a',
    marginTop: 8,
  },

  progressBackground: {
    height: 7,
    backgroundColor: '#bfdbfe',
    borderRadius: 10,
    marginTop: 15,
    overflow: 'hidden',
  },

  progressFill: {
    height: 7,
    backgroundColor: '#2563eb',
    borderRadius: 10,
  },

  listHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    marginTop: 4,
    marginBottom: 10,
  },

  sectionTitle: {
    fontSize: 19,
    fontWeight: 'bold',
    color: '#0f172a',
  },

  taskCount: {
    color: '#64748b',
    fontSize: 13,
  },

  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 100,
    flexGrow: 1,
  },

  emptyText: {
    textAlign: 'center',
    marginTop: 45,
    fontSize: 16,
    color: '#64748b',
  },

  loader: {
    marginTop: 30,
  },

  taskCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    padding: 14,
    borderRadius: 10,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },

  taskMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },

  checkbox: {
    width: 23,
    height: 23,
    borderWidth: 2,
    borderColor: '#94a3b8',
    borderRadius: 6,
    marginRight: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },

  checkboxDone: {
    backgroundColor: '#2563eb',
    borderColor: '#2563eb',
  },

  checkmark: {
    color: '#ffffff',
    fontWeight: 'bold',
  },

  taskTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#0f172a',
  },

  completedTitle: {
    textDecorationLine: 'line-through',
    color: '#94a3b8',
  },

  description: {
    color: '#64748b',
    fontSize: 13,
    marginTop: 4,
  },

  status: {
    fontSize: 12,
    marginTop: 5,
  },

  doneStatus: {
    color: '#15803d',
  },

  pendingStatus: {
    color: '#d97706',
  },

  deleteButton: {
    padding: 8,
    marginLeft: 5,
  },

  deleteText: {
    color: '#dc2626',
    fontWeight: '600',
  },

  fab: {
    position: 'absolute',
    right: 22,
    bottom: 24,
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: '#2563eb',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 5,
  },

  fabText: {
    color: '#ffffff',
    fontSize: 32,
    lineHeight: 36,
  },

  addHeader: {
  flexDirection: 'row',
  alignItems: 'center',
  paddingVertical: 12,
  paddingHorizontal: 12,
  backgroundColor: '#203D63',
  borderBottomWidth: 1,
  borderBottomColor: '#203D63',
},

  backButton: {
  paddingVertical: 8,
  paddingHorizontal: 6,
  zIndex: 10,
  elevation: 5,
},

  backText: {
  color: '#FFFFFF',
  fontWeight: '600',
  fontSize: 14,
  marginRight: 20,
},

  formContainer: {
    padding: 20,
  },
});