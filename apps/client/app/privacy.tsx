import { ScrollView, Text } from "react-native";
import { styles } from "@/lib/theme";

export default function PrivacyScreen() {
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.pad}>
      <Text style={styles.h1}>Privacy notice</Text>
      <Text style={styles.muted}>Draft for the demo. Replace it with the URL you host before anyone real uses the app.</Text>
      <Text style={styles.text}>Coach App stores health information so a coach can coach: body weight, measurements, progress photos, food and training logs, sleep, steps, and check-in answers. Under UK GDPR that is special category data. An account is only created after explicit consent.</Text>
      <Text style={styles.text}>You can export your data and delete your account from You. Deleting removes your profile, logs, photos and messages. The shared food library is not personal data.</Text>
      <Text style={styles.text}>Records a coach keeps about a protocol are not shown in this app. The app does not sell data and does not take payment inside the app.</Text>
    </ScrollView>
  );
}
