import { Platform } from "react-native";
import * as Updates from "expo-updates";

let updateCheckStarted = false;

export const syncAppUpdate = async () => {
  if (updateCheckStarted || __DEV__ || Platform.OS === "web" || !Updates.isEnabled) {
    return;
  }

  updateCheckStarted = true;

  try {
    const update = await Updates.checkForUpdateAsync();

    if (!update.isAvailable) {
      return;
    }

    const downloadedUpdate = await Updates.fetchUpdateAsync();

    if (downloadedUpdate.isNew) {
      await Updates.reloadAsync();
    }
  } catch (error) {
    console.warn("Nao foi possivel verificar atualizacoes do app.", error);
  }
};
