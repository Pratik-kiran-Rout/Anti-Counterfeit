import { Box, Paper, Typography, Autocomplete, MenuItem, Checkbox, FormControlLabel } from '@mui/material';
import heroBg from "../../img/herobg.png";
import { TextField, Button } from '@mui/material';
import { useEffect, useState } from 'react';
import useAuth from '../../hooks/useAuth';
import { ethers } from "ethers";
import api, { CONTRACT_ADDRESS } from '../../api/axios';
import Geocode from "react-geocode";
import dayjs from 'dayjs';
import { useLocation, useNavigate } from 'react-router-dom';
import abi from '../../utils/Identeefi.json';

const ONCHAIN = process.env.REACT_APP_ONCHAIN !== 'false';
const options = ["true", "false"];

const getEthereumObject = () => window.ethereum;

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

const UpdateProductDetails = () => {

    const [currentAccount, setCurrentAccount] = useState("");
    const [currDate, setCurrDate] = useState('');
    const [currLatitude, setCurrLatitude] = useState("");
    const [currLongtitude, setCurrLongtitude] = useState("");
    const [currName, setCurrName] = useState("");
    const [currLocation, setCurrLocation] = useState("");
    const [serialNumber, setSerialNumber] = useState("");
    const [isSold, setIsSold] = useState(false);
    const [condition, setCondition] = useState("Good");
    const [note, setNote] = useState("");
    const [buyerWallet, setBuyerWallet] = useState("");
    const [price, setPrice] = useState("");
    const [loading, setLoading] = useState("");


    const CONTRACT_ABI = abi.abi;

    const { auth } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const qrData = location.state?.qrData;


    useEffect(() => {
        if (!qrData) {
            navigate('/scanner');
            return;
        }
        const data = qrData.split(",");
        setSerialNumber(data[1] || "");

        findMetaMaskAccount().then((account) => {
            if (account !== null) {
                setCurrentAccount(account);
            }
        });
    }, [qrData, navigate]);

    useEffect(() => {
        console.log("useEffect 3")

        getUsername();
        getCurrentTimeLocation();
    }, []);


    useEffect(() => {
        if (!currLatitude || !currLongtitude) return;
        const geocodeKey = process.env.REACT_APP_GEOCODE_API_KEY || '';
        if (!geocodeKey) {
            setCurrLocation(`${Number(currLatitude).toFixed(4)}; ${Number(currLongtitude).toFixed(4)}`);
            return;
        }
        Geocode.setApiKey(geocodeKey);

        Geocode.fromLatLng(currLatitude, currLongtitude).then(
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

                setCurrLocation(address.replace(/,/g, ';'));
                console.log("city, state, country: ", city, state, country);
                console.log("address:", address);
            },
            (error) => {
                console.error(error);
            }
        );

    }, [currLatitude, currLongtitude]);

    const getCurrentTimeLocation = () => {
        setCurrDate(dayjs().unix())
        navigator.geolocation.getCurrentPosition(function (position) {
            setCurrLatitude(position.coords.latitude);
            setCurrLongtitude(position.coords.longitude);
        });
    }

       

    const getUsername = async () => {
        try {
            const res = await api.get(`/profile/${auth.user}`);
            setCurrName(res?.data?.[0]?.name || auth.user || auth.role);
        } catch (err) {
            setCurrName(auth.user || auth.role);
        }
    }

    const updateProduct = async (e) => {
        e.preventDefault();
        if (!qrData) return;

        const [, serial, token] = qrData.split(",");
        const ts = Number(currDate || dayjs().unix());
        let txHash = null;

        if (ONCHAIN) {
            try {
                const { ethereum } = window;
                if (ethereum) {
                    const provider = new ethers.providers.Web3Provider(ethereum);
                    const signer = provider.getSigner();
                    const productContract = new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, signer);
                    const registerTxn = await productContract.addProductHistory(
                        serialNumber || serial,
                        currName || auth.user || auth.role,
                        currLocation || "",
                        ts.toString(),
                        0,
                        isSold
                    );
                    setLoading("Mining (Add Product History) ...");
                    const receipt = await registerTxn.wait();
                    txHash = receipt.transactionHash;
                }
            } catch (error) {
                console.warn("on-chain custody update failed, saving DB custody mirror", error);
            }
        }

        try {
            await api.post('/custody', {
                serial,
                token,
                actor: currName || auth.user || auth.role,
                role: auth.role,
                location: currLocation || "",
                timestamp: ts,
                txHash,
                condition: condition || "Good",
                note: note || null,
                isSold,
                buyerWallet: buyerWallet || null,
                price: price || null,
            });
            setLoading("Done! Product custody updated successfully!");
            navigate('/passport', { state: { qrData } });
        } catch (error) {
            setLoading(error.response?.data?.error || error.message);
        }
    }

    const handleSubmit = async (e) => {
        e.preventDefault();
        console.log("here")
        setLoading("Please pay the transaction fee to update the product details...")
        await updateProduct(e);


    }

    const handleBack = () => {
        navigate(-1)
    }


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
            zIndex: -2,
            overflowY: "scroll"
        }}>

            <Paper elevation={3} sx={{ width: "400px", margin: "auto", marginTop: "10%", marginBottom: "10%", padding: "3%", backgroundColor: "#e3eefc" }}>

                <Typography
                    variant="h2"
                    sx={{
                        textAlign: "center", marginBottom: "3%",
                        fontFamily: 'Gambetta', fontWeight: "bold", fontSize: "2.5rem"
                    }}
                >
                    Update Product Details</Typography>

                    <TextField
                        fullWidth
                        id="outlined-disabled"
                        margin="normal"
                        label="Serial Number"
                        disabled

                        value={serialNumber}
                    />

                    <TextField
                        fullWidth
                        id="outlined-disabled"
                        margin="normal"
                        label="Name"
                        disabled
                        value={currName}
                    />
                    <TextField
                        fullWidth
                        id="outlined-disabled"
                        margin="normal"
                        label="Location"
                        disabled
                        multiline
                        minRows={2}
                        value={currLocation.replace(/;/g, ",")}
                    />
                    {/* <TextField
                        fullWidth
                        id="outlined-basic"
                        margin="normal"
                        label="Location"
                        multiline
                        minRows={2}
                        value={isSold.toString()}
                        onChange={setIsSold}
                    /> */}

                    <TextField
                        fullWidth
                        select
                        margin="normal"
                        label="Condition"
                        value={condition}
                        onChange={(e) => setCondition(e.target.value)}
                    >
                        <MenuItem value="Good">Good</MenuItem>
                        <MenuItem value="Damaged">Damaged</MenuItem>
                        <MenuItem value="Delayed">Delayed</MenuItem>
                    </TextField>

                    <TextField
                        fullWidth
                        margin="normal"
                        label="Custody Note (optional)"
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                    />

{auth.role === 'retailer' && (
    <>
        <FormControlLabel
            control={<Checkbox checked={isSold} onChange={(e) => setIsSold(e.target.checked)} />}
            label="Mark as Sold"
        />
        {isSold && (
            <>
                <TextField
                    fullWidth
                    margin="normal"
                    label="Buyer Wallet (optional 0x...)"
                    value={buyerWallet}
                    onChange={(e) => setBuyerWallet(e.target.value)}
                />
                <TextField
                    fullWidth
                    margin="normal"
                    label="Sale Price (optional)"
                    type="number"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                />
            </>
        )}
    </>
)}

                    <TextField
                        fullWidth
                        id="outlined-disabled"
                        margin="normal"
                        label="Date"
                        disabled

                        value={dayjs(currDate * 1000).format("MMMM D, YYYY h:mm A")}
                    />

                {loading === "" ? null
                        : <Typography
                            variant="body2"
                            sx={{
                                textAlign: "center", marginTop: "3%"
                            }}
                        >
                            {loading}
                        </Typography>
                    }
                    
                
                <Box
                    sx={{
                        width: "100%",
                        display: "flex",
                        justifyContent: "center",
                    }}
                >

                        <Button
                            variant="contained"
                            type="submit"
                            onClick={handleSubmit}
                            sx={{ textAlign: "center", width: "50%", marginTop: "3%", backgroundColor: '#98b5d5', '&:hover': { backgroundColor: '#618dbd' } }}
                            >
                            Update Product
                        </Button>
                    </Box>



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
            </Paper>
        </Box>
    )
}

export default UpdateProductDetails;