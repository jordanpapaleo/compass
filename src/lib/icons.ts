// Register the bundled Unicons set (the same `uil:*` names Helm and Judgement
// use) up front, so icons render without Iconify fetching them from the network.
import { addCollection } from "@iconify/react";
import icons from "@iconify-json/uil/icons.json";

addCollection(icons);
