// Footprint map: a 64 m toroidal patch, ~3 cm texels. STAMP draws one print (heel and toe as two soft
// ellipses): depth in red, the id of the 64 m world tile in green so prints never reappear after the
// patch wraps. FADE multiplies depth down as wind refills the prints.
#ifdef STAMP
uniform vec2 uC;uniform float uYaw,uK,uTile;in vec2 vUv;out vec4 o;
void main(){
  vec2 d=(gl_FragCoord.xy-uC)/32.;  // in metres (32 texels per metre)
  d-=floor(d/64.+.5)*64.;
  float c=cos(uYaw),s=sin(uYaw);vec2 l=vec2(c*d.x+s*d.y,s*d.x-c*d.y); // x: right, y: forward
  float toe=1.-smoothstep(.6,1.,length((l-vec2(0,.07))/vec2(.055,.085)));
  float heel=1.-smoothstep(.6,1.,length((l+vec2(0,.09))/vec2(.045,.06)));
  float k=max(toe,heel)*uK;
  o=vec4(k,k>0.?uTile:0.,0,1);
}
#endif
#ifdef FADE
uniform float uF;out vec4 o;
void main(){o=vec4(uF,1,1,1);}
#endif
