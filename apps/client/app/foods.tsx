import { ScrollView } from "react-native";
import { FoodLog } from "@/components/food-log";
import { styles } from "@/lib/theme";

export default function FoodsScreen() {
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.pad}>
      <FoodLog />
    </ScrollView>
  );
}
