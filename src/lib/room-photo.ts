import * as ImagePicker from 'expo-image-picker';
import { Alert } from 'react-native';

import { persistPhoto } from './photos';
import { newId } from './records-context';

/** 방 전체 사진 찍기/고르기. 취소하면 null */
export async function pickRoomPhoto(source: 'camera' | 'library'): Promise<string | null> {
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.5 };
  let result: ImagePicker.ImagePickerResult;
  if (source === 'camera') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('카메라 권한이 필요해요', '설정에서 카메라 권한을 허용하거나 사진첩에서 골라 주세요.');
      return null;
    }
    result = await ImagePicker.launchCameraAsync(options);
  } else {
    result = await ImagePicker.launchImageLibraryAsync(options);
  }
  const uri = !result.canceled ? result.assets?.[0]?.uri : undefined;
  if (!uri) return null;
  return persistPhoto(uri, newId());
}
