// Storage setup only. Keep HTTP closed until dedicated Access protection is ready.
export default {
 fetch(){return new Response(null,{status:404,headers:{'Cache-Control':'no-store'}});}
};
