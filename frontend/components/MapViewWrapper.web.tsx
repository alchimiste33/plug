// Web stub - react-native-maps is native-only, expose null components
import React from "react";
import { View, Text, StyleSheet } from "react-native";

const MapView = (props: any) => (
  <View style={[styles.stub, props.style]}>
    <Text style={styles.text}>Carte non disponible sur le web</Text>
    {props.children}
  </View>
);

const Marker = (_props: any) => null;
const PROVIDER_DEFAULT = undefined;

const styles = StyleSheet.create({
  stub: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#18181B",
  },
  text: { color: "#A1A1AA", fontSize: 13 },
});

export { MapView, Marker, PROVIDER_DEFAULT };
export default MapView;
