// Birds over an oasis, fully analytic (no simulation): instance id -> circling path, bank, flapping
// with glides. Instances 0..27 wading birds over the water, 28..30 large raptors soaring higher.
#ifdef VERT
layout(location=0) in vec3 aP;layout(location=1) in float aPart;
uniform mat4 uVP;uniform vec3 uCamO;uniform vec4 uOa;uniform float uTime;
out vec3 vRel,vAlb;out float vShade;
float h1(float n){return fract(sin(n*127.1)*43758.5453);}
void main(){
  float i=float(gl_InstanceID),big=step(27.5,i);
  float r1=h1(i),r2=h1(i+7.),r3=h1(i+19.);
  float R=mix(15.+r1*uOa.w*.85,uOa.w+60.+r1*120.,big),alt=mix(6.+r2*26.,60.+r2*60.,big);
  float sp=mix(9.+r3*4.,7.+r3*2.,big),dir=r1<.5?-1.:1.;
  float an=uTime*sp/R*dir+r2*6.2832;
  vec2 c=uOa.xy+vec2(sin(r3*6.28),cos(r3*6.28))*R*.15;
  vec3 pos=vec3(c.x+cos(an)*R,uOa.z+alt+3.*sin(uTime*.4+r1*9.),c.y+sin(an)*R);
  vec3 fw=normalize(vec3(-sin(an)*dir,0,cos(an)*dir)),rt=vec3(fw.z,0,-fw.x);
  float bank=-dir*mix(.35,.25,big);
  vec3 upv=vec3(0,1,0)*cos(bank)+rt*sin(bank);rt=normalize(cross(fw,upv));
  // flap with glides (raptors mostly glide)
  float glide=smoothstep(.2,.5,sin(uTime*.35+r2*20.))*(1.-big)+big;
  float fl=sin(uTime*(8.+r3*4.)+r1*30.)*(1.-glide)*.9+.12;
  vec3 p=aP*mix(1.9,2.6,big);
  // white egret-like birds with dark wingtips; raptors dark brown
  vAlb=big>.5?vec3(.1,.08,.06):aPart>1.5?vec3(.08,.07,.07):vec3(.8,.78,.74);
  // wings held in a shallow V (dihedral) plus the flap, so birds read as dark Vs from any side
  if(aPart>.5)p.y+=abs(p.x)*(mix(.32,.12,big)+sin(fl)*(aPart>1.5?1.3:.9));
  vec3 w=pos+rt*p.x+upv*p.y+fw*p.z;
  vRel=w-uCamO;vShade=.5+.5*upv.y;
  gl_Position=uVP*vec4(vRel,1);
}
#else
in vec3 vRel,vAlb;in float vShade;
uniform vec3 uLs,uAmb;uniform highp sampler3D uAP;uniform vec2 uRes;uniform float uKeyE,uPE;
out vec4 o;
void main(){
  vec3 col=vAlb*.3183*(uLs*(.35+.65*vShade)+uAmb*3.14);
  vec4 ap=texture(uAP,vec3(gl_FragCoord.xy/uRes,sqrt(length(vRel)/32000.)));
  o=vec4(min((col*ap.a+ap.rgb*uKeyE)*uPE,vec3(6e4)),1);
}
#endif
