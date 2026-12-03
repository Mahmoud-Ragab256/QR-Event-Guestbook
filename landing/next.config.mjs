import {config} from 'dotenv';
import path from 'node:path';
config({path:path.resolve('.env')});
const api='http://127.0.0.1:'+(process.env.API_PORT||4100);
const client='http://127.0.0.1:5173';
export default {devIndicators:false,async rewrites(){return {beforeFiles:[{source:'/api/:path*',destination:api+'/api/:path*'}],afterFiles:[],fallback:[{source:'/:path*',destination:client+'/:path*'}]}}};
