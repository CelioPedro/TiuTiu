// Mesmos plugins que o original registra (inline-23).
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { DrawSVGPlugin } from "gsap/DrawSVGPlugin";
import { MotionPathPlugin } from "gsap/MotionPathPlugin";
import { CustomEase } from "gsap/CustomEase";
import { CustomBounce } from "gsap/CustomBounce";

gsap.registerPlugin(SplitText, ScrollTrigger, DrawSVGPlugin, MotionPathPlugin, CustomEase, CustomBounce);

export { gsap, ScrollTrigger, SplitText, DrawSVGPlugin, MotionPathPlugin, CustomEase, CustomBounce };
