import React, { useState, useEffect } from "react";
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
import * as Speech from "expo-speech"; // For Text-to-Speech
import * as Notifications from "expo-notifications"; // For Notifications
import * as Location from "expo-location"; // For Location
import * as SMS from "expo-sms"; // For SMS functionality
import { Accelerometer } from "expo-sensors"; // For motion detection
import Icon from "react-native-vector-icons/MaterialIcons"; // For settings icon

export default function EmergencyMessage() {
  const [isActive, setIsActive] = useState(false);
  const [contacts, setContacts] = useState([]);
  const [voicePrompt, setVoicePrompt] = useState(true);
  const [notifPrompt, setNotifPrompt] = useState(true);
  const [location, setLocation] = useState(null);
  const [textInput, setTextInput] = useState("");
  const [modalVisible, setModalVisible] = useState(false);
  const [monitoringSensor, setMonitoringSensor] = useState(null);

  useEffect(() => {
    async function getCurrentLocation() {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Permission to access location was denied");
        return;
      }

      const loca = await Location.getCurrentPositionAsync({});
      setLocation(loca.coords);
    }

    getCurrentLocation();
  }, []);

  const handlBtnActive = () => {
    if (contacts.length === 0) {
      Alert.alert("no contacts added");
    } else {
      setIsActive(!isActive);
      if (!isActive) {
        const sub = Accelerometer.addListener(({ x, y, z }) => {
          const magnitude = Math.sqrt(x * x + y * y + z * z);
          if (magnitude > 3.0) {
            detectDanger();
          }
        });
        setMonitoringSensor(sub);
        triggerPrompt("alert activated, monitoring for danger");
      } else {
        if (monitoringSensor) {
          monitoringSensor.remove();
        }
        setMonitoringSensor(null);
        triggerPrompt("alert deactivated");
      }
    }
  };

  const triggerPrompt = (message) => {
    if (voicePrompt) {
      Speech.speak(message);
    }
    if (notifPrompt) {
      //   Notifications.setNotificationCategoryAsync("test" , [{
      //     buttonTitle:"accept",
      //     identifier:"first",
      //   },
      //   {
      //     buttonTitle:"reject"
      //   }
      // ])
      if (notifPrompt) {
        Notifications.scheduleNotificationAsync({
          content: {
            title: "Emergency Alert",
            body: message,
          },
          trigger: null,
        });
      }
    }
  };

  const detectDanger = () => {
    triggerPrompt(
      "Emergency detected, do you want to send a emergency message"
    );
    if (voicePrompt) {
      Speech.speak("respond yes");
      setTimeout(() => {
        handlUserRespone(true);
      }, 10000);
    }
  };

  const handlUserRespone = (response) => {
    if (response) {
      sendSmsMessage();
    }
  };

  const sendSmsMessage = async () => {
    if (contacts.length === 0) {
      Alert.alert("No contacts ");
      return;
    }

    const { coords } = await Location.getCurrentPositionAsync({});
    const message = `Emergency, here's my location ${
      (coords.latitude, coords.longitude)
    }`;
    const isAvailable = await SMS.isAvailableAsync();

    if (isAvailable) {
      const numbers = contacts.map((c) => c.text);
      await SMS.sendSMSAsync(numbers, message);
      Alert.alert("message sent");
    } else {
      Alert.alert("no service avialabe");
    }
  };

  const createContacts = () => {
    if (textInput.trim() === "" || isNaN(textInput)) {
      Alert.alert("err");
    } else {
      const newContact = { id: contacts.length, text: textInput };
      setContacts([...contacts, newContact]);
      setTextInput("");
    }
  };

  const removeItem = (id) => {
    setContacts((preItem) => preItem.filter((item) => item.id !== id));
  };

  return (
    <View>
      <Text style={styles.btn}>
        <Button title="isActive" onPress={handlBtnActive} />
      </Text>
      <TextInput
        placeholder="enter a contact"
        value={textInput}
        onChangeText={(text) => setTextInput(text)}
      />
      <Button title="addContact" onPress={createContacts} />

      <FlatList
        data={contacts}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <>
            <Text>{item.text}</Text>
            <Button title="removeContact" onPress={() => removeItem(item.id)} />
          </>
        )}
      />
      <Button title="open" onPress={() => setModalVisible(true)} />

      <Modal
        animationType="slide"
        transparent={true}
        visible={modalVisible}
        onRequestClose={() => setModalVisible(false)}
      >
        <Text>
          Enable voice Prompt
          <Switch value={voicePrompt} onValueChange={setVoicePrompt} />
        </Text>
        <Text>
          Enable notifications Prompt
          <Switch value={notifPrompt} onValueChange={setNotifPrompt} />
        </Text>
        <Button title="close" onPress={() => setModalVisible(false)} />
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  btn: {
    textAlign: "center",
    margin: 100,
  },
});
