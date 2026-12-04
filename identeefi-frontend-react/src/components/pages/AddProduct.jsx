import { Box, Paper, Typography } from '@mui/material';
import heroBg from "../../img/herobg.png";
import { TextField, Button, Link } from '@mui/material';
import { useEffect, useState } from 'react';
import { ethers } from "ethers";
import axios from 'axios';
import api, { API_BASE_URL, CONTRACT_ADDRESS } from '../../api/axios';
import abi from '../../utils/Identeefi.json';
import QRCode from 'qrcode.react';
import dayjs from 'dayjs';
import useAuth from '../../hooks/useAuth';
import useCredits from '../../hooks/useCredits';
import { useNavigate } from 'react-router-dom';
import Geocode from "react-geocode";
import { color } from '@mui/system';
import WalletConnect from './WalletConnect';

const QR_COST = Number(process.env.REACT_APP_QR_COST || 5);
const ONCHAIN = process.env.REACT_APP_ONCHAIN !== 'false';
// import {pinataSDK} from '@pinata/sdk';

// import pinataSDK  from "@pinata/sdk";

const getEthereumObject = () => window.ethereum;
const explorerBaseUrl = (process.env.REACT_APP_EXPLORER_TX_URL || "").trim();
/*
 * This function returns the first linked account found.
 * If there is no account linked, it will return null.
 */
const findMetaMaskAccount = async () => {
    try {
        const ethereum = getEthereumObject();

        /*
        * First make sure we have access to the Ethereum object.
        */
        if (!ethereum) {
            console.error("Make sure you have Metamask!");
            alert("Make sure you have Metamask!");
            return null;
        }

        console.log("We have the Ethereum object", ethereum);
        const accounts = await ethereum.request({ method: "eth_accounts" });

        if (accounts.length !== 0) {
            const account = accounts[0];
            console.log("Found an authorized account:", account);
            return account;
        } else {
            console.error("No authorized account found");
            return null;
        }
    } catch (error) {
        console.error(error);
        return null;
    }
};


const AddProduct = () => {

    const [currentAccount, setCurrentAccount] = useState("");
    const [serialNumber, setSerialNumber] = useState("");
    const [name, setName] = useState("");
    const [brand, setBrand] = useState("");
    const [description, setDescription] = useState("");
    //expiry
    const [timeInDays, setTimeInDays] = useState("365");
    const [image, setImage] = useState({
        file: [],
        filepreview: null
    });
    const [qrData, setQrData] = useState('');
    const [qrPng, setQrPng] = useState('');
    const [chainNote, setChainNote] = useState('');
    const [manuDate, setManuDate] = useState('');
    const [manuLatitude, setManuLatitude] = useState("");
    const [manuLongtitude, setManuLongtitude] = useState("");
    const [manuName, setManuName] = useState("");
    const [loading, setLoading] = useState("");
    const [manuLocation, setManuLocation] = useState("");
    const [isUnique, setIsUnique] = useState(true);
    const [fileImg, setFileImg] = useState(null);

    const [metadataUrl, setMetadataUrl] = useState('');
    const { balance, busy, buy, spend, refund } = useCredits(currentAccount);


    const contractABI = abi.abi;

    const { auth } = useAuth();
    const navigate = useNavigate();

    useEffect(() => {
        findMetaMaskAccount().then((account) => {
            if (account !== null) {
                setCurrentAccount(account);
            }
        });
        getUsername();
        getCurrentTimeLocation();

        const eth = getEthereumObject();
        const onAccountsChanged = (accounts) => {
            setCurrentAccount(accounts && accounts.length ? accounts[0] : "");
        };
        if (eth?.on) {
            eth.on("accountsChanged", onAccountsChanged);
        }
        return () => {
            if (eth?.removeListener) {
                eth.removeListener("accountsChanged", onAccountsChanged);
            }
        };
    }, []);

    useEffect(() => {
        if (!manuLatitude || !manuLongtitude) return;
        const geocodeKey = process.env.REACT_APP_GEOCODE_API_KEY || '';
        if (!geocodeKey) {
            setManuLocation(`${Number(manuLatitude).toFixed(4)}; ${Number(manuLongtitude).toFixed(4)}`);
            return;
        }
        Geocode.setApiKey(geocodeKey);

        Geocode.fromLatLng(manuLatitude, manuLongtitude).then(
            (response) => {
                const address = response.results[0].formatted_address;
                let city, state, country;
                for (let i = 0; i < response.results[0].address_components.length; i++) {
                    for (let j = 0; j < response.results[0].address_components[i].types.length; j++) {
                        switch (response.results[0].address_components[i].types[j]) {
                            case "locality":
                                city = response.results[0].address_components[i].long_name;
                                break;
                            case "administrative_area_level_1":
                                state = response.results[0].address_components[i].long_name;
                                break;
                            case "country":
                                country = response.results[0].address_components[i].long_name;
                                break;
                        }
                    }
                }
                setManuLocation(address.replace(/,/g, ';'));
                console.log("city, state, country: ", city, state, country);
                console.log("address:", address);
            },
            (error) => {
                console.error(error);
            }
        );

    }, [manuLatitude, manuLongtitude]);

    const generateQRCode = async (serialNumber) => {
        const data = CONTRACT_ADDRESS + ',' + serialNumber
        setQrData(data);
        console.log("QR Code: ", qrData);

    }

    const downloadQR = () => {
        const canvas = document.getElementById("QRCode");
        const pngUrl = canvas
            .toDataURL("image/png")
            .replace("image/png", "image/octet-stream");
        let downloadLink = document.createElement("a");
        downloadLink.href = pngUrl;
        downloadLink.download = `${serialNumber}.png`;
        document.body.appendChild(downloadLink);
        downloadLink.click();
        document.body.removeChild(downloadLink);
    };


    const handleBack = () => {
        navigate(-1)
    }

    const handleImage = async (e) => {
        setImage({
            ...image,
            file: e.target.files[0],
            filepreview: URL.createObjectURL(e.target.files[0])
        })
    }

    const getUsername = async () => {
        try {
            const res = await api.get(`/profile/${auth.user}`);
            setManuName(res?.data?.[0]?.name || auth.user || "Manufacturer");
        } catch (err) {
            setManuName(auth.user || "Manufacturer");
        }
    }

    const connectMetaMask = async () => {
        const ethereum = getEthereumObject();
        if (!ethereum) {
            alert("Make sure you have Metamask!");
            return;
        }
        const accounts = await ethereum.request({ method: "eth_requestAccounts" });
        if (accounts.length > 0) setCurrentAccount(accounts[0]);
    };

    const uploadImage = async (img) => {
        if (!img?.file || !(img.file instanceof File)) return null;
        const data = new FormData();
        data.append("image", img.file);
        await api.post('/upload/product', data, {
            headers: { "Content-Type": "multipart/form-data" }
        });
        return img.file.name;
    }


    const uploadImageToIPFS = async (imageFile) => {
        const formData = new FormData();
        formData.append('file', imageFile);

        try {
            const pinataKey = process.env.REACT_APP_PINATA_API_KEY || '';
            const pinataSecret = process.env.REACT_APP_PINATA_API_SECRET || '';
            if (!pinataKey || !pinataSecret) return null;
            const resFile = await axios.post('https://api.pinata.cloud/pinning/pinFileToIPFS', formData, {
                maxRedirects: 0,
                headers: {
                    'Content-Type': 'multipart/form-data',
                    pinata_api_key: pinataKey,
                    pinata_secret_api_key: pinataSecret
                }
            });
            return `https://aquamarine-accessible-takin-121.mypinata.cloud/ipfs/${resFile.data.IpfsHash}`;
        } catch (error) {
            console.error("Error uploading image to IPFS:", error);
            throw error;
        }
    }

    const uploadMetadataToIPFS = async (metadata) => {
        console.log('starting');

        const jsonBlob = new Blob([JSON.stringify(metadata)], { type: 'application/json' });

        const formData = new FormData();
        formData.append('file', jsonBlob, 'metadata.json');

        const API_KEY = process.env.REACT_APP_PINATA_API_KEY || '';
        const API_SECRET = process.env.REACT_APP_PINATA_API_SECRET || '';
        if (!API_KEY || !API_SECRET) return null;

        const url = `https://api.pinata.cloud/pinning/pinFileToIPFS`;

        try {
            const response = await axios.post(url, formData, {
                maxContentLength: "Infinity",
                headers: {
                    "Content-Type": `multipart/form-data; boundary=${formData._boundary}`,
                    'pinata_api_key': API_KEY,
                    'pinata_secret_api_key': API_SECRET
                }
            });

            console.log(response);
            //   setIPFSHASH(response.data.IpfsHash);
            console.log("ipfs: ", response.data.IpfsHash);
            return `https://aquamarine-accessible-takin-121.mypinata.cloud/ipfs/${response.data.IpfsHash}`;

        } catch (error) {
            console.error('Error uploading to IPFS', error);
        }
    }


    const registerProduct = async (e) => {
        e.preventDefault();

        try {
            const { ethereum } = window;

            if (ethereum) {
                setLoading("Mining Block...");
                const imageUrl = await uploadImageToIPFS(image.file);
                console.log("imageUrl", imageUrl)
                // Prepare metadata
                const metadata = {
                    name,
                    brand,
                    serialNumber,
                    description,
                    image: imageUrl,
                    manuName,
                    manuLocation,
                    manuDate: manuDate.toString()
                };

                // setLoading("Uploading metadata to IPFS...");
                const metadataUrl = await uploadMetadataToIPFS(metadata);
                setMetadataUrl(metadataUrl);

                console.log("metadataUrl", metadataUrl);

                const provider = new ethers.providers.Web3Provider(ethereum);
                const signer = provider.getSigner();
                const productContract = new ethers.Contract(CONTRACT_ADDRESS, contractABI, signer);

                console.log("Initiating transaction...");

                const registerTxn = await productContract.registerProduct(name, brand, serialNumber, description.replace(/,/g, ';'), image.file.name, manuName, manuLocation, manuDate.toString());
                console.log("Mining (Registering Product) ...", registerTxn.hash);
                setLoading("Mining (Register Product) ...");

                const receipt = await registerTxn.wait();
                console.log("Mined (Register Product) --", receipt.transactionHash);
                setLoading(receipt.transactionHash);

                generateQRCode(serialNumber);

                const product = await productContract.getProduct(serialNumber);
                console.log("Retrieved product...", product);

            } else {
                console.error("Ethereum object doesn't exist!");
            }
        } catch (error) {
            console.error("Error registering product:", error);
        }
    }

    const getCurrentTimeLocation = () => {
        setManuDate(dayjs().unix())
        navigator.geolocation.getCurrentPosition(function (position) {
            setManuLatitude(position.coords.latitude);
            setManuLongtitude(position.coords.longitude);
        });
    }

    const addProductDB = async (e) => {
        try {
            const profileData = JSON.stringify({
                "serialNumber": serialNumber,
                "name": name,
                "brand": brand,
            });

            const res = await axios.post(`${API_BASE_URL}/addproduct`, profileData,
                {
                    headers: { 'Content-Type': 'application/json' },
                });

            console.log(JSON.stringify(res.data));



        } catch (err) {
            console.log(err);
        }
    }

    const checkUnique = async () => {
        const res = await api.get('/product/serialNumber');
        const unique = !res.data.some((p) => p.serialnumber === serialNumber.trim());
        setIsUnique(unique);
        return unique;
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        const serial = serialNumber.trim();
        if (!serial || !name.trim() || !brand.trim()) {
            return alert("Serial Number, Name, and Brand are required");
        }
        if (!currentAccount) return alert("Connect MetaMask first");
        if (balance < QR_COST) return alert(`Insufficient AuthCoin (ATC) (need ${QR_COST} ATC). Click Buy 10 ATC first.`);
        if (!(await checkUnique())) return alert("Serial already registered");

        const nowUnix = manuDate ? Number(manuDate) : dayjs().unix();
        const days = Math.max(1, Number(timeInDays) || 365);
        const expiryUnix = nowUnix + days * 86400;

        setLoading("Spending credits & generating QR...");
        setChainNote("");
        let spendReceipt;
        try {
            spendReceipt = await spend(QR_COST);
            const uploadedImage = await uploadImage(image);

            let txHash = null;
            if (ONCHAIN) {
                try {
                    const { ethereum } = window;
                    if (!ethereum) throw new Error("MetaMask not found");
                    setLoading("Confirm on-chain transaction in MetaMask...");
                    const provider = new ethers.providers.Web3Provider(ethereum);
                    const signer = provider.getSigner();
                    const c = new ethers.Contract(CONTRACT_ADDRESS, contractABI, signer);
                    const tx = await c.registerProduct(
                        name.trim(),
                        brand.trim(),
                        serial,
                        (description || "").replace(/,/g, ";"),
                        uploadedImage || "",
                        manuName || auth.user || "Manufacturer",
                        manuLocation || "",
                        expiryUnix.toString()
                    );
                    setLoading("Mining (Register Product) ...");
                    txHash = (await tx.wait()).transactionHash;
                } catch (err) {
                    console.warn("on-chain failed, off-chain ledger mode", err);
                    setChainNote("Registered off-chain (local ledger). On-chain tx pending.");
                }
            } else {
                setChainNote("Registered off-chain (local ledger).");
            }

            const { data } = await api.post('/qr/generate', {
                serial,
                name: name.trim(),
                brand: brand.trim(),
                description,
                image: uploadedImage,
                manufacturer: manuName || auth.user || "Manufacturer",
                location: manuLocation || "",
                manufacturedAt: nowUnix,
                expiryAt: expiryUnix,
                txHash,
                wallet: currentAccount,
                spendReceipt,
            });

            setQrData(data.qrData);
            setQrPng(data.png);
            setLoading(txHash || "QR generated successfully!");
        } catch (err) {
            if (spendReceipt) {
                await refund(spendReceipt).catch(() => {});
            }
            setLoading("");
            alert(err.response?.data?.error || err.message);
        }
    };

    return (
        <Box sx={{
            backgroundImage: `url(${heroBg})`,
            minHeight: "80vh",
            backgroundRepeat: "no-repeat",
            position: 'absolute',
            left: 0,
            right: 0,
            top: 0,
            bottom: 0,
            backgroundSize: 'cover',
            backgroundRepeat: 'no-repeat',
            zIndex: -2,
            overflowY: "scroll"
        }}>
            <Box
                sx={{
                    position: 'absolute',
                    top: 20,
                    right: 20,
                }}
            >
                <WalletConnect />
            </Box>
            <Paper elevation={3} sx={{ width: "400px", margin: "auto", marginTop: "10%", marginBottom: "10%", padding: "3%", backgroundColor: "#e3eefc" }}>
                <Typography
                    variant="h2"
                    sx={{
                        textAlign: "center", marginBottom: "3%",
                        fontFamily: 'Gambetta', fontWeight: "bold", fontSize: "2.5rem"
                    }}
                >
                    Add Product</Typography>
                <div style={{ padding: 12, border: "1px solid #9ab", borderRadius: 8, marginBottom: 16, backgroundColor: "#f4f8ff" }}>
                    <b>Wallet:</b> {currentAccount ? `${currentAccount.slice(0, 6)}...${currentAccount.slice(-4)}` : "not connected"}
                    {!currentAccount && (
                        <Button size="small" variant="text" onClick={connectMetaMask} sx={{ ml: 1 }}>
                            Connect MetaMask
                        </Button>
                    )}
                    <br />
                    <b>AuthCoin (ATC):</b> {balance} ATC <small>(cost: {QR_COST} ATC/QR, simulated)</small>
                    <br />
                    <Button
                        type="button"
                        variant="outlined"
                        size="small"
                        disabled={!currentAccount || busy}
                        sx={{ mt: 1 }}
                        onClick={async () => {
                            try {
                                const r = await buy(10);
                                alert("Purchased 10 AuthCoin (ATC)\nReceipt: " + r.slice(0, 16) + "...");
                            } catch (err) {
                                alert(err.response?.data?.error || err.message);
                            }
                        }}
                    >
                        Buy 10 ATC
                    </Button>
                </div>
                <form onSubmit={handleSubmit}>
                    <TextField
                        fullWidth
                        error={!isUnique}
                        helperText={!isUnique ? "Serial Number already exists" : ""}
                        id="outlined-basic"
                        margin="normal"
                        label="Serial Number"
                        variant="outlined"
                        inherit="False"
                        onChange={(e) => setSerialNumber(e.target.value)}
                        value={serialNumber}
                    />

                    <TextField
                        fullWidth
                        id="outlined-basic"
                        margin="normal"
                        label="Name"
                        variant="outlined"
                        inherit="False"
                        onChange={(e) => setName(e.target.value)}
                        value={name}
                    />

                    <TextField
                        fullWidth
                        id="outlined-basic"
                        margin="normal"
                        label="Brand"
                        variant="outlined"
                        inherit="False"
                        onChange={(e) => setBrand(e.target.value)}
                        value={brand}
                    />

                    <TextField
                        fullWidth
                        id="outlined-basic"
                        margin="normal"
                        label="Description"
                        variant="outlined"
                        inherit="False"
                        multiline
                        minRows={2}
                        onChange={(e) => setDescription(e.target.value)}
                        value={description}
                    />

                    <TextField
                        fullWidth
                        id="outlined-expiry"
                        margin="normal"
                        label="Expiry (days)"
                        type="number"
                        variant="outlined"
                        onChange={(e) => setTimeInDays(e.target.value)}
                        value={timeInDays}
                        inputProps={{ min: 1 }}
                    />


                    <Button
                        variant="outlined"
                        component="label"
                        fullWidth
                        sx={{ marginTop: "3%", marginBottom: "3%" }}
                    >
                        Upload Image
                        <input
                            type="file"
                            hidden
                            onChange={handleImage}
                        />
                    </Button>

                    {image.filepreview !== null ?
                        <img src={image.filepreview} alt="preview" style={{ width: "100%", height: "100%" }} />
                        : null}

                    {qrData !== "" ? <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', marginTop: '3%' }}>
                        <QRCode
                            value={qrData}
                            id="QRCode" />
                    </div> : null}

                    {qrPng && !qrData && (
                        <div style={{ display: 'flex', justifyContent: 'center', marginTop: '3%' }}>
                            <img src={qrPng} alt="Product QR" />
                        </div>
                    )}

                    {chainNote && (
                        <Typography variant="body2" color="text.secondary" sx={{ textAlign: "center", mt: 1 }}>
                            {chainNote}
                        </Typography>
                    )}

                    {qrData !== "" ? <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', marginTop: '3%' }}>
                        <Button
                            variant="outlined"
                            component="label"
                            fullWidth
                            sx={{ marginTop: "3%", marginBottom: "3%" }}
                            onClick={downloadQR}
                        >
                            Download
                        </Button>

                    </div> : null}

                    {metadataUrl && (
                        <Typography
                            variant="body2"
                            sx={{
                                textAlign: "center", marginTop: "3%"
                            }}
                        >
                            <Link
                                href={metadataUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                View Metadata on IPFS
                            </Link>
                        </Typography>
                    )}


                    {
                        isUnique ? (
                            loading !== "" && (
                                <Typography
                                    variant="body2"
                                    sx={{
                                        textAlign: "center", marginTop: "3%"
                                    }}
                                >
                                    {
                                        loading.length === 66 ? (
                                            explorerBaseUrl ? (
                                                <Link href={`${explorerBaseUrl}${loading}`}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                >
                                                    See the Transaction on Block Explorer
                                                </Link>
                                            ) : (
                                                `Transaction mined: ${loading.slice(0, 14)}... (local chain)`
                                            )
                                        ) : loading
                                    }
                                </Typography>
                            )
                        ) : (
                            <p style={{ textAlign: 'center', color: 'red' }}>Product already exists</p>

                        )
                    }


                    <Button
                        variant="contained"
                        type="submit"
                        sx={{ width: "100%", marginTop: "3%", backgroundColor: '#98b5d5', '&:hover': { backgroundColor: '#618dbd' } }}
                        onClick={getCurrentTimeLocation}
                    >
                        Add Product
                    </Button>

                    <Box
                        sx={{
                            width: "100%",
                            display: "flex",
                            justifyContent: "center",
                        }}
                    >


                        <Button
                            onClick={handleBack}
                            sx={{
                                marginTop: "5%",
                            }}
                        >
                            Back
                        </Button>

                    </Box>

                </form>

            </Paper>


        </Box>
    );
}

export default AddProduct;