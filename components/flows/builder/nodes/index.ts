import StartNode from "./StartNode";
import AdReferralTriggerNode from "./AdReferralTriggerNode";
import TextMessageNode from "./TextMessageNode";
import ImageNode from "./ImageNode";
import VideoNode from "./VideoNode";
import DocumentNode from "./DocumentNode";
import CarouselNode from "./CarouselNode";
import ButtonsNode from "./ButtonsNode";
import SelectionListNode from "./SelectionListNode";

export const nodeTypes = {
  start: StartNode,
  ad_referral: AdReferralTriggerNode,
  text_message: TextMessageNode,
  image: ImageNode,
  video: VideoNode,
  document: DocumentNode,
  carousel: CarouselNode,
  buttons: ButtonsNode,
  selection_list: SelectionListNode,
};

export {
  StartNode,
  AdReferralTriggerNode,
  TextMessageNode,
  ImageNode,
  VideoNode,
  DocumentNode,
  CarouselNode,
  ButtonsNode,
  SelectionListNode,
};

