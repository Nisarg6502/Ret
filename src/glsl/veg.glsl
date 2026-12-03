// Instanced vegetation: wind sway (tips move most, gusts plus flutter), wrapped diffuse for thin
// geometry lit by sun, moon and sky, then aerial perspective. Pre-exposed HDR output.
#ifdef VERT
layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec3 aC;
layout(location=3) in float aW;layout(location=4) in vec4 aI;layout(location=5) in vec2 aJ;
uniform mat4 uVP;uniform vec3 uCamO;uniform vec2 uWd;uniform float uU10,uTime;uniform int uKind;
out vec3 vN,vC,vRel;
void main(){
  float c=cos(aI.w),s=sin(aI.w);
  vec3 p=aP*aJ.x;p=vec3(c*p.x-s*p.z,p.y,s*p.x+c*p.z);
  vec3 n=vec3(c*aN.x-s*aN.z,aN.y,s*aN.x+c*aN.z);
  // sway: steady lean with the wind, gusts and a quicker flutter, scaled by distance up the plant
  float k=uKind==3?.09:uKind==2?.035:.012;
  float g=.6+.4*sin(uTime*(1.1+aJ.y)+aI.x*.05)+.25*sin(uTime*4.3+aJ.y*20.+aP.y*3.);
  p.xz+=uWd*aW*aW*uU10*k*g*aJ.x;
  p.y-=aW*aW*uU10*k*.25*abs(g)*aJ.x;
  vec3 w=p+aI.xyz;
  vRel=w-uCamO;vN=n;vC=aC;
  gl_Position=uVP*vec4(vRel,1);
}
#elif defined(DEPTH)
out vec4 o;
void main(){o=vec4(1);}
#else
in vec3 vN,vC,vRel;
uniform vec3 uSunD,uMoonD,uLs,uLm,uAmb;uniform highp sampler3D uAP;uniform vec2 uRes;uniform float uKeyE,uPE;uniform int uKey;
out vec4 o;
void main(){
  vec3 n=normalize(vN);
  if(!gl_FrontFacing)n=-n;
  float sv=vegShadow(vRel,.012);
  float ds=max(dot(n,uSunD)*.6+.4,0.)*(uKey==0?sv:1.),dm=max(dot(n,uMoonD)*.6+.4,0.)*(uKey==1?sv:1.);
  vec3 col=vC*.3183*(uLs*ds+uLm*dm+uAmb*(.6+.4*n.y)*3.14);
  float dist=length(vRel);
  vec4 ap=texture(uAP,vec3(gl_FragCoord.xy/uRes,sqrt(dist/32000.)));
  o=vec4(min((col*ap.a+ap.rgb*uKeyE)*uPE,vec3(6e4)),1);
}
#endif
