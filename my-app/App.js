import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  Button,
  TouchableOpacity,
  Modal,
  Switch,
  Alert,
  FlatList,
  TextInput,
  StyleSheet,
} from "react-native";
import * as Speech from "expo-speech";
import * as Notifications from "expo-notifications";
import * as Location from "expo-location";
import * as SMS from "expo-sms";
import { Accelerometer } from "expo-sensors";
import Icon from "react-native-vector-icons/MaterialIcons";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

const App = () => {
  const [contacts, setContacts] = useState([]);
  const [isAlertActive, setIsAlertActive] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [isVoiceEnabled, setIsVoiceEnabled] = useState(true);
  const [isNotificationEnabled, setIsNotificationEnabled] = useState(true);
  const [newContact, setNewContact] = useState("");
  const [location, setLocation] = useState(null);
  const [subscription, setSubscription] = useState(null);

  const respone = useRef();

  useEffect(() => {
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Permission Denied", "Location permission is required.");
        return;
      }

      const loc = await Location.getCurrentPositionAsync({});
      setLocation(loc.coords);
    })();
  }, []);

  const toggleAlert = () => {
    if (contacts.length === 0) {
      Alert.alert(
        "No Contacts Added",
        "Please add at least one emergency contact before activating the alert. You can add contacts in the 'Add Contacts' section."
      );
      return;
    }

    setIsAlertActive(!isAlertActive);
    if (!isAlertActive) {
      const sub = Accelerometer.addListener(({ x, y, z }) => {
        const magnitude = Math.sqrt(x * x + y * y + z * z);
        if (magnitude > 3.0) detectDanger();
      });
      setSubscription(sub);

      triggerPrompt("Alert activated. Monitoring for danger.");
    } else {
      if (subscription) {
        subscription.remove();
      }
      setSubscription(null);
      triggerPrompt("Alert deactivated.");
    }
  };

  const triggerPrompt = (message) => {
    if (isVoiceEnabled) Speech.speak(message);
    if (isNotificationEnabled) {
      Notifications.scheduleNotificationAsync({
        content: { title: "Emergency Alert", body: message },
        trigger: null,
      });
    }
  };

  const detectDanger = () => {
    triggerPrompt(
      "Danger detected. Do you want to send an emergency message? Say Yes or No."
    );
    if (isVoiceEnabled) {
      Speech.speak("Say Yes to send the emergency message or No to cancel.");
      setTimeout(() => handleUserResponse(true), 10000);
    }
    if (isNotificationEnabled) {
      Notifications.setNotificationCategoryAsync("Emergency Alert", [
        {
          buttonTitle: "Yes",
          identifier: "accept",
        },
        {
          buttonTitle: "No",
          identifier: "reject",
        },
      ]);

      Notifications.scheduleNotificationAsync({
        content: {
          title: "sending SMS Emergency",
          body: "Danger detected. Do you want to send an emergency message? Press Yes to accept or No to decline",
          categoryIdentifier: "Emergency Alert",
        },
        trigger: null,
      });

      respone.current = Notifications.addNotificationResponseReceivedListener(
        (res) => {
          const action = res.actionIdentifier;
          if (action === "accept") {
            handleUserResponse(true);
            Notifications.dismissAllNotificationsAsync();
          } else if (action === "reject") {
            Notifications.dismissAllNotificationsAsync();
          }
        }
      );
    }
  };

  useEffect(() => {
    return () => {
      if (respone.current) {
        Notifications.removeNotificationSubscription(respone.current);
      }
    };
  });

  const handleUserResponse = (response) => {
    if (response) {
      sendEmergencyMessage();
    }
  };

  const sendEmergencyMessage = async () => {
    if (contacts.length === 0) {
      Alert.alert("Error", "No emergency contacts added. Please add contacts.");
      return;
    }

    const { coords } = await Location.getCurrentPositionAsync({});
    const message = `Emergency! My location is: https://maps.google.com/?q=${coords.latitude},${coords.longitude}`;
    const isAvailable = await SMS.isAvailableAsync();

    if (isAvailable) {
      const numbers = contacts.map((c) => c.number);
      await SMS.sendSMSAsync(numbers, message);
      Alert.alert("Message Sent", "Emergency message sent to your contacts.");
    } else {
      Alert.alert("Error", "SMS service is not available.");
    }
  };

  const addContact = () => {
    if (newContact.trim() === "") {
      Alert.alert("Error", "Please enter a valid phone number.");
      return;
    }
    setContacts([
      ...contacts,
      { id: Date.now().toString(), number: newContact },
    ]);
    setNewContact("");
  };

  const removeContact = (id) => {
    setContacts(contacts.filter((c) => c.id !== id));
  };

  return (
    <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
      <TouchableOpacity
        style={styles.settingsIcon}
        onPress={() => setModalVisible(true)}
      >
        <Text style={styles.text}>Add Contacts</Text>
        <Icon name="settings" size={30} color="#000" />
      </TouchableOpacity>

      <Text style={{ fontSize: 24, marginBottom: 20 }}>
        Emergency Contact App
      </Text>

      <Button
        title={isAlertActive ? "Deactivate Alert" : "Activate Alert"}
        onPress={toggleAlert}
        color={isAlertActive ? "red" : "green"}
      />
      <Text style={styles.textLocation}>
        Current Location:
        {location
          ? `${location.latitude}, ${location.longitude}`
          : "Unavailable"}
      </Text>

      <Modal
        animationType="slide"
        transparent={true}
        visible={modalVisible}
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalContent}>
            <Text style={{ fontSize: 18, marginBottom: 20 }}>Settings</Text>

            <View style={styles.settingRow}>
              <Text>Enable Voice Prompt</Text>
              <Switch
                value={isVoiceEnabled}
                onValueChange={setIsVoiceEnabled}
              />
            </View>
            <View style={styles.settingRow}>
              <Text>Enable Notification Prompt</Text>
              <Switch
                value={isNotificationEnabled}
                onValueChange={setIsNotificationEnabled}
              />
            </View>

            <Text style={{ marginTop: 20, marginBottom: 10 }}>
              Emergency Contacts
            </Text>
            <FlatList
              data={contacts}
              keyExtractor={(item) => item.id}
              renderItem={({ item }) => (
                <View style={styles.contactRow}>
                  <Text>{item.number}</Text>
                  <Button
                    title="Delete"
                    onPress={() => removeContact(item.id)}
                    color="red"
                  />
                </View>
              )}
            />
            <TextInput
              placeholder="Add Contact Number"
              value={newContact}
              onChangeText={setNewContact}
              style={styles.input}
              keyboardType="phone-pad"
            />
            <Button title="Add Contact" onPress={addContact} />

            <Button
              title="Close"
              onPress={() => setModalVisible(false)}
              color="blue"
              style={{ marginTop: 10 }}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  settingsIcon: {
    position: "absolute",
    top: 50,
    right: 20,
    zIndex: 10,
    flexDirection: "row",
    alignItems: "center",
  },
  modalContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.5)",
  },
  modalContent: {
    width: "90%",
    backgroundColor: "white",
    borderRadius: 10,
    padding: 20,
    alignItems: "center",
    elevation: 10,
  },
  settingRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    width: "100%",
    marginBottom: 20,
  },
  input: {
    height: 40,
    borderColor: "gray",
    borderWidth: 1,
    width: "100%",
    marginBottom: 10,
    paddingHorizontal: 10,
  },
  contactRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    width: "100%",
    marginBottom: 10,
  },
  text: {
    marginRight: 10,
    fontSize: 18,
  },
  textLocation: {
    marginTop: 10,
    fontSize: 16,
  },
});

export default App;
